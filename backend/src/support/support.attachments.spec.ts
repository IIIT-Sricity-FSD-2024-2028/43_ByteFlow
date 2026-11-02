import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import {
  actor,
  createSupportTestContext,
  fakeFile,
  pngBuffer,
  SupportTestContext,
} from "./support.test-context";

jest.setTimeout(60000);

describe("Support attachments (real PostgreSQL + private storage)", () => {
  let ctx: SupportTestContext;
  let ticketId: number;

  beforeAll(async () => {
    ctx = await createSupportTestContext();
  });

  afterAll(async () => {
    await ctx.cleanup();
  });

  beforeEach(async () => {
    await ctx.ds.query(
      `TRUNCATE support_tickets, support_messages, support_attachments,
                support_ticket_history, support_feedback
       RESTART IDENTITY CASCADE`,
    );
    const ticket = await ctx.tickets.createTicket(actor(ctx.users.farmerA), {
      subject: "Attachment ticket",
      description: "Used to exercise the attachment allowlist and access rules.",
      categoryId: 8,
      priority: "MEDIUM",
    } as any);
    ticketId = ticket.id;
    for (const file of fs.readdirSync(ctx.uploadsDir)) {
      fs.rmSync(path.join(ctx.uploadsDir, file), { force: true });
    }
  });

  const farmerA = () => actor(ctx.users.farmerA);
  const farmerB = () => actor(ctx.users.farmerB);
  const agentA = () => actor(ctx.users.agentA);
  const agentB = () => actor(ctx.users.agentB);

  it("stores a valid PNG in the private directory and returns metadata", async () => {
    const dto = await ctx.tickets.uploadCustomerAttachment(
      farmerA(),
      ticketId,
      fakeFile(),
    );
    expect(dto.mimeType).toBe("image/png");
    expect(dto.visibility).toBe("CUSTOMER");
    expect(dto.downloadUrl).toBe(
      `/api/support/tickets/${ticketId}/attachments/${dto.id}`,
    );
    expect(JSON.stringify(dto)).not.toContain(ctx.uploadsDir);

    const stored = fs.readdirSync(ctx.uploadsDir);
    expect(stored).toHaveLength(1);
    expect(stored[0]).toMatch(new RegExp(`^${ticketId}-[a-f0-9]{16}\\.png$`));
  });

  it("rejects unsupported mime types", async () => {
    await expect(
      ctx.tickets.uploadCustomerAttachment(
        farmerA(),
        ticketId,
        fakeFile({ mimetype: "text/plain" }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(fs.readdirSync(ctx.uploadsDir)).toHaveLength(0);
  });

  it("rejects content whose magic bytes do not match the declared type", async () => {
    const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
    await expect(
      ctx.tickets.uploadCustomerAttachment(
        farmerA(),
        ticketId,
        fakeFile({ mimetype: "image/png", buffer: jpegBytes, size: jpegBytes.length }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects files larger than 5 MB and missing files", async () => {
    await expect(
      ctx.tickets.uploadCustomerAttachment(
        farmerA(),
        ticketId,
        fakeFile({ size: 6 * 1024 * 1024 }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      ctx.tickets.uploadCustomerAttachment(farmerA(), ticketId, undefined),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("treats 5 MB as an inclusive maximum at the service boundary", async () => {
    // The contract, the client validator and the service all read "max 5 MB" as
    // inclusive. The transport (multer/busboy) compares inclusively too, so its limit
    // is raised by one byte in support.multer.ts to keep this service the authority.
    const MAX = 5 * 1024 * 1024;
    const accepted = await ctx.tickets.uploadCustomerAttachment(
      farmerA(),
      ticketId,
      fakeFile({ size: MAX }),
    );
    expect(accepted).toBeTruthy();
    await expect(
      ctx.tickets.uploadCustomerAttachment(
        farmerA(),
        ticketId,
        fakeFile({ size: MAX + 1 }),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("hides internal attachments from the customer and blocks their download", async () => {
    await ctx.agent.assign(agentA(), ticketId, undefined);
    const internal = await ctx.agent.uploadAttachment(
      agentA(),
      ticketId,
      fakeFile({ originalname: "internal.pdf", mimetype: "application/pdf", buffer: Buffer.from("%PDF-1.7\n%test\n") }),
      "INTERNAL",
    );
    expect(internal.visibility).toBe("INTERNAL");

    const detail = await ctx.tickets.getCustomerTicket(farmerA(), ticketId);
    expect(detail.attachments).toHaveLength(0);

    await expect(
      ctx.tickets.downloadAttachment(farmerA(), ticketId, internal.id),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // The assigned agent can download it.
    const file = await ctx.tickets.downloadAttachment(agentA(), ticketId, internal.id);
    expect(file.mimeType).toBe("application/pdf");
  });

  it("blocks downloads across customers and across agents", async () => {
    const dto = await ctx.tickets.uploadCustomerAttachment(
      farmerA(),
      ticketId,
      fakeFile(),
    );

    await expect(
      ctx.tickets.downloadAttachment(farmerB(), ticketId, dto.id),
    ).rejects.toMatchObject({ status: 403 });

    // Agent B sees the ticket only while it is unassigned; once agent A owns it,
    // agent B is denied.
    await ctx.agent.assign(agentA(), ticketId, undefined);
    await expect(
      ctx.tickets.downloadAttachment(agentB(), ticketId, dto.id),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      ctx.tickets.downloadAttachment(agentA(), ticketId, dto.id),
    ).resolves.toBeTruthy();
  });

  it("returns 404 when the stored file disappeared", async () => {
    const dto = await ctx.tickets.uploadCustomerAttachment(
      farmerA(),
      ticketId,
      fakeFile(),
    );
    const stored = fs.readdirSync(ctx.uploadsDir)[0];
    fs.rmSync(path.join(ctx.uploadsDir, stored));
    await expect(
      ctx.tickets.downloadAttachment(farmerA(), ticketId, dto.id),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("links an attachment to an agent reply and rejects a visibility mismatch", async () => {
    await ctx.agent.assign(agentA(), ticketId, undefined);
    const visible = await ctx.agent.uploadAttachment(
      agentA(),
      ticketId,
      fakeFile(),
      "CUSTOMER",
    );
    const internal = await ctx.agent.uploadAttachment(
      agentA(),
      ticketId,
      fakeFile(),
      "INTERNAL",
    );

    await expect(
      ctx.agent.internalNote(agentA(), ticketId, {
        body: "internal with wrong attachment",
        attachmentIds: [visible.id],
      } as any),
    ).rejects.toBeInstanceOf(BadRequestException);

    const reply = await ctx.agent.reply(agentA(), ticketId, {
      body: "Screenshot attached.",
      attachmentIds: [visible.id],
    } as any);
    expect(reply.message.visibility).toBe("CUSTOMER");

    const row = await ctx.repos.attachments.findOne({
      where: { id: visible.id },
    });
    expect(Number(row?.messageId)).toBe(Number(reply.message.id));

    const note = await ctx.agent.internalNote(agentA(), ticketId, {
      body: "Internal screenshot",
      attachmentIds: [internal.id],
    } as any);
    const internalRow = await ctx.repos.attachments.findOne({
      where: { id: internal.id },
    });
    expect(Number(internalRow?.messageId)).toBe(Number(note.id));
  });

  it("validates the signature of every allowlisted type", async () => {
    const webp = Buffer.concat([
      Buffer.from("RIFF"),
      Buffer.from([0x1a, 0x00, 0x00, 0x00]),
      Buffer.from("WEBPVP8 "),
      Buffer.alloc(8),
    ]);
    const pdf = Buffer.from("%PDF-1.7\nhello\n");
    const jpeg = Buffer.concat([
      Buffer.from([0xff, 0xd8, 0xff, 0xe0]),
      Buffer.alloc(8),
    ]);
    const png = pngBuffer();

    const cases: Array<[string, Buffer, string]> = [
      ["image/webp", webp, ".webp"],
      ["application/pdf", pdf, ".pdf"],
      ["image/jpeg", jpeg, ".jpg"],
      ["image/png", png, ".png"],
    ];
    for (const [mimeType, buffer, extension] of cases) {
      const dto = await ctx.tickets.uploadCustomerAttachment(
        farmerA(),
        ticketId,
        fakeFile({ mimetype: mimeType, buffer, size: buffer.length }),
      );
      expect(dto.mimeType).toBe(mimeType);
      const stored = fs.readdirSync(ctx.uploadsDir).find((name) => name.endsWith(extension));
      expect(stored).toBeTruthy();
    }
  });

  it("keeps storage keys server-side only", async () => {
    const dto = await ctx.tickets.uploadCustomerAttachment(
      farmerA(),
      ticketId,
      fakeFile(),
    );
    expect((dto as any).storageKey).toBeUndefined();
    expect(Object.keys(dto).sort()).toEqual(
      [
        "createdAt",
        "downloadUrl",
        "fileSize",
        "id",
        "messageId",
        "mimeType",
        "originalFilename",
        "ticketId",
        "visibility",
      ].sort(),
    );
  });
});
