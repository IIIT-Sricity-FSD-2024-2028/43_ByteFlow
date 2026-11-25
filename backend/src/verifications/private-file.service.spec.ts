import * as fs from "fs";
import * as os from "os";
import * as path from "path";
import {
  PASSPORT_MIN_DIMENSION,
  PrivateFileService,
  readImageDimensions,
  stripJpegMetadata,
  stripPngMetadata,
} from "./private-file.service";

/** Build a minimal but structurally valid PNG of the given dimensions. */
function makePng(width: number, height: number): Buffer {
  const signature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdrData = Buffer.alloc(13);
  ihdrData.writeUInt32BE(width, 0);
  ihdrData.writeUInt32BE(height, 4);
  ihdrData[8] = 8; // bit depth
  ihdrData[9] = 6; // colour type RGBA
  const ihdr = chunk("IHDR", ihdrData);
  // A tEXt chunk that metadata stripping must remove.
  const text = chunk("tEXt", Buffer.from("Comment\0sensitive", "latin1"));
  const iend = chunk("IEND", Buffer.alloc(0));
  return Buffer.concat([signature, ihdr, text, iend]);
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "latin1");
  // CRC content is irrelevant to the parsers under test.
  const crc = Buffer.alloc(4);
  return Buffer.concat([length, typeBuf, data, crc]);
}

/** Minimal JPEG: SOI, an APP1/EXIF segment, an SOF0 with dimensions, EOI. */
function makeJpeg(width: number, height: number): Buffer {
  const parts: Buffer[] = [Buffer.from([0xff, 0xd8])];
  // APP1 EXIF marker with junk payload
  const exifPayload = Buffer.from("Exif\0\0SECRET-GPS-DATA", "latin1");
  const app1Len = Buffer.alloc(2);
  app1Len.writeUInt16BE(exifPayload.length + 2, 0);
  parts.push(Buffer.from([0xff, 0xe1]), app1Len, exifPayload);
  // SOF0
  const sof = Buffer.alloc(15);
  sof.writeUInt16BE(17, 0); // segment length (2 + 15)
  sof[2] = 8; // precision
  sof.writeUInt16BE(height, 3);
  sof.writeUInt16BE(width, 5);
  sof[7] = 3; // components
  parts.push(Buffer.from([0xff, 0xc0]), sof);
  parts.push(Buffer.from([0xff, 0xd9]));
  return Buffer.concat(parts);
}

function writeTemp(buffer: Buffer, originalName: string, mimetype: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verif-upload-"));
  const storedName = `${Date.now()}-test${path.extname(originalName)}`;
  const filePath = path.join(dir, storedName);
  fs.writeFileSync(filePath, buffer);
  return {
    path: filePath,
    originalname: originalName,
    filename: storedName,
    mimetype,
    size: buffer.length,
    dir,
  } as any;
}

describe("readImageDimensions", () => {
  it("reads PNG dimensions from IHDR", () => {
    expect(readImageDimensions(makePng(640, 800), "image/png")).toEqual({
      width: 640,
      height: 800,
    });
  });
  it("reads JPEG dimensions from SOF0", () => {
    expect(readImageDimensions(makeJpeg(1024, 768), "image/jpeg")).toEqual({
      width: 1024,
      height: 768,
    });
  });
  it("returns null for a truncated PNG", () => {
    expect(readImageDimensions(Buffer.from([0x89, 0x50]), "image/png")).toBeNull();
  });
});

describe("metadata stripping", () => {
  it("removes the PNG text chunk", () => {
    const stripped = stripPngMetadata(makePng(10, 10));
    expect(stripped.includes(Buffer.from("sensitive"))).toBe(false);
    // The image is still readable afterwards.
    expect(readImageDimensions(stripped, "image/png")).toEqual({
      width: 10,
      height: 10,
    });
  });

  it("removes the JPEG EXIF segment", () => {
    const stripped = stripJpegMetadata(makeJpeg(20, 20));
    expect(stripped.includes(Buffer.from("SECRET-GPS-DATA"))).toBe(false);
    expect(readImageDimensions(stripped, "image/jpeg")).toEqual({
      width: 20,
      height: 20,
    });
  });
});

describe("PrivateFileService.store", () => {
  const service = new PrivateFileService();
  const cleaned: string[] = [];

  afterAll(() => {
    for (const dir of cleaned) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  const store = async (
    buffer: Buffer,
    originalName: string,
    mimetype: string,
    docType: string,
  ) => {
    const file = writeTemp(buffer, originalName, mimetype);
    cleaned.push(file.dir);
    return service.store(file, docType);
  };

  it("accepts a valid PNG passport photo above the minimum size", async () => {
    const stored = await store(
      makePng(PASSPORT_MIN_DIMENSION, PASSPORT_MIN_DIMENSION),
      "passport.png",
      "image/png",
      "PASSPORT_PHOTO",
    );
    expect(stored.width).toBe(PASSPORT_MIN_DIMENSION);
    expect(stored.mimeType).toBe("image/png");
    expect(stored.sha256).toHaveLength(64);
  });

  it("rejects a passport photo below 600x600", async () => {
    await expect(
      store(makePng(300, 300), "small.png", "image/png", "PASSPORT_PHOTO"),
    ).rejects.toThrow(/at least 600/);
  });

  it("rejects a .txt file that claims to be a PDF", async () => {
    await expect(
      store(
        Buffer.from("this is plainly not a pdf"),
        "fake.pdf",
        "application/pdf",
        "GOVERNMENT_ID",
      ),
    ).rejects.toThrow(/does not match its declared type/);
  });

  it("rejects a text file with a .pdf extension even when the mimetype lies", async () => {
    await expect(
      store(
        Buffer.from("PK not really a pdf"),
        "resume.pdf",
        "application/pdf",
        "DEGREE_CERTIFICATE",
      ),
    ).rejects.toThrow(/not valid|does not match/i);
  });

  it("rejects a PNG whose declared mimetype is a PDF", async () => {
    await expect(
      store(makePng(700, 700), "photo.png", "application/pdf", "GOVERNMENT_ID"),
    ).rejects.toThrow(/does not match its declared type/);
  });

  it("rejects an unsupported extension", async () => {
    await expect(
      store(Buffer.from("%PDF-1.4 ..."), "doc.docx", "application/pdf", "OTHER"),
    ).rejects.toThrow(/Unsupported file extension/);
  });

  it("accepts a real PDF signature", async () => {
    const pdf = Buffer.concat([
      Buffer.from("%PDF-1.4\n"),
      Buffer.from("1 0 obj << /Type /Catalog >> endobj\n"),
      Buffer.from("%%EOF\n"),
    ]);
    const stored = await store(pdf, "certificate.pdf", "application/pdf", "CCA_CERTIFICATE");
    expect(stored.mimeType).toBe("application/pdf");
    expect(stored.width).toBeNull();
  });

  it("rejects a PDF over 5MB", async () => {
    const huge = Buffer.concat([
      Buffer.from("%PDF-1.4\n"),
      Buffer.alloc(5 * 1024 * 1024 + 10, 0x20),
    ]);
    await expect(
      store(huge, "huge.pdf", "application/pdf", "OTHER"),
    ).rejects.toThrow(/smaller than 5MB/);
  });

  it("rejects a passport photo over 2MB", async () => {
    const big = Buffer.concat([
      makePng(700, 700),
      Buffer.alloc(2 * 1024 * 1024 + 10, 0x00),
    ]);
    await expect(
      store(big, "big.png", "image/png", "PASSPORT_PHOTO"),
    ).rejects.toThrow(/smaller than 2MB/);
  });

  it("rejects a PDF supplied as a passport photo", async () => {
    const pdf = Buffer.from("%PDF-1.4\ntrailer\n%%EOF");
    await expect(
      store(pdf, "passport.pdf", "application/pdf", "PASSPORT_PHOTO"),
    ).rejects.toThrow(/PNG or JPEG/);
  });

  it("leaves no file behind when validation fails", async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "verif-upload-"));
    cleaned.push(dir);
    const fileName = `${Date.now()}-leak.pdf`;
    const filePath = path.join(dir, fileName);
    fs.writeFileSync(filePath, Buffer.from("not a pdf at all"));
    await expect(
      service.store(
        {
          path: filePath,
          originalname: "leak.pdf",
          filename: fileName,
          mimetype: "application/pdf",
          size: 16,
        } as any,
        "GOVERNMENT_ID",
      ),
    ).rejects.toThrow();
    expect(fs.existsSync(filePath)).toBe(false);
  });
});

describe("PrivateFileService.resolve", () => {
  const service = new PrivateFileService();
  it("refuses path traversal attempts", () => {
    expect(service.resolve("../../etc/passwd")).toBeNull();
    expect(service.resolve("/etc/passwd")).toBeNull();
    expect(service.resolve("sub/dir/file.pdf")).toBeNull();
  });
  it("returns null for a missing file", () => {
    expect(service.resolve("definitely-not-here.pdf")).toBeNull();
  });
});
