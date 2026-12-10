// Verification documents are kept outside any served folder, under random names.
import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createHash, randomBytes } from 'crypto';
import { createReadStream } from 'fs';
import { mkdir, rm, writeFile } from 'fs/promises';
import { extname, join, resolve } from 'path';
import { IMAGE_ONLY } from './rules';

export const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
const TYPES: Record<string, { mime: string; signature: number[] }> = {
  '.png': { mime: 'image/png', signature: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a] },
  '.jpg': { mime: 'image/jpeg', signature: [0xff, 0xd8, 0xff] },
  '.pdf': { mime: 'application/pdf', signature: [0x25, 0x50, 0x44, 0x46, 0x2d] },
};
export interface Upload { originalname: string; mimetype: string; buffer: Buffer }

// Camera and editor metadata (including GPS position) is removed from images.
function stripJpeg(data: Buffer) {
  const kept = [data.subarray(0, 2)];
  let at = 2;
  while (at + 4 <= data.length && data[at] === 0xff && data[at + 1] !== 0xda) {
    const marker = data[at + 1];
    const end = at + 2 + data.readUInt16BE(at + 2);
    if (![0xe1, 0xed, 0xfe].includes(marker)) kept.push(data.subarray(at, end));
    at = end;
  }
  return Buffer.concat([...kept, data.subarray(at)]);
}
function stripPng(data: Buffer) {
  const kept = [data.subarray(0, 8)];
  for (let at = 8; at + 12 <= data.length; ) {
    const end = at + 12 + data.readUInt32BE(at);
    if (!['tEXt', 'iTXt', 'zTXt', 'eXIf', 'tIME'].includes(data.toString('latin1', at + 4, at + 8))) kept.push(data.subarray(at, end));
    at = end;
  }
  return Buffer.concat(kept);
}
function dimensions(data: Buffer, extension: string): [number, number] | null {
  if (extension === '.png') return data.length >= 24 ? [data.readUInt32BE(16), data.readUInt32BE(20)] : null;
  for (let at = 2; at + 9 <= data.length && data[at] === 0xff; at += 2 + data.readUInt16BE(at + 2)) {
    const marker = data[at + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [data.readUInt16BE(at + 7), data.readUInt16BE(at + 5)];
  }
  return null;
}

@Injectable()
export class FileStore {
  constructor(private readonly config: ConfigService) {}

  private path(name: string) {
    return join(resolve(this.config.get<string>('UPLOAD_DIR') || join(__dirname, '../../storage/uploads')), name);
  }

  // The extension, declared type and file signature must all agree.
  async save(file: Upload | undefined, docType: string) {
    const fail = (message: string): never => {
      throw new BadRequestException({ message, errors: [{ field: docType, message }] });
    };
    if (!file?.buffer?.length) fail('Choose a file to upload.');
    const { originalname, mimetype } = file!;
    const extension = extname(originalname).toLowerCase().replace('.jpeg', '.jpg');
    const type = TYPES[extension];
    if (!type) fail('Allowed file types are PNG, JPG and PDF.');
    let data = file!.buffer;
    if (type.mime !== mimetype || !type.signature.every((byte, i) => data[i] === byte)) fail('The file content does not match its type.');
    const photo = IMAGE_ONLY.includes(docType);
    if (photo && extension === '.pdf') fail('Upload an image (PNG or JPG) for this document.');
    if (data.length > (photo ? MAX_PHOTO_BYTES : MAX_FILE_BYTES)) fail(`The file must be ${photo ? 2 : 5} MB or smaller.`);
    if (extension !== '.pdf') {
      const size = dimensions(data, extension);
      if (!size) fail('The image file is not readable.');
      const [width, height] = size!;
      if (docType === 'PASSPORT_PHOTO' && (width < 600 || height < 600)) fail(`Passport photograph must be at least 600 x 600 pixels (received ${width} x ${height}).`);
      if (docType === 'LIVE_SELFIE' && (width < 320 || height < 240)) fail(`The selfie must be at least 320 x 240 pixels (received ${width} x ${height}).`);
      data = extension === '.png' ? stripPng(data) : stripJpeg(data);
    }
    const storedName = randomBytes(24).toString('hex') + extension;
    await mkdir(this.path(''), { recursive: true, mode: 0o700 });
    await writeFile(this.path(storedName), data, { mode: 0o600 });
    // Only the base name is kept, for display.
    const originalName = Buffer.from(originalname, 'latin1').toString('utf8').replace(/[^\p{L}\p{N} ._()-]/gu, '_')
      // A file named after an ID number must not repeat it on screen.
      .replace(/\d{4}[ ._-]?\d{4}[ ._-]?(?=\d{4})/g, 'XXXXXXXX').slice(-120);
    return { storedName, originalName, mime: type.mime, size: data.length, sha256: createHash('sha256').update(data).digest('hex') };
  }

  read(storedName: string) {
    return createReadStream(this.path(storedName));
  }

  remove(storedName: string) {
    return rm(this.path(storedName), { force: true });
  }
}
