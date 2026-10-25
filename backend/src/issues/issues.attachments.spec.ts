import { ForbiddenException, NotFoundException, BadRequestException } from "@nestjs/common";
import { IssuesService } from "./issues.service";
import { UserRole } from "../common/enums/role.enum";

describe("IssuesService — photo attachment access control (Feature 3)", () => {
  const issue = {
    id: 42,
    reporterId: 10,
    assigneeId: 11,
    status: "open",
    attachments: [
      {
        filename: "1700000000-abcdef.png",
        originalName: "leak.png",
        mimetype: "image/png",
        size: 1234,
        uploadedBy: 10,
        uploadedAt: new Date().toISOString(),
      },
    ],
    history: [],
  };

  let service: IssuesService;
  let repository: any;
  let uploadService: any;

  beforeEach(() => {
    repository = {
      getRaw: jest.fn(async () => issue),
      addAttachment: jest.fn(async () => issue),
      create: jest.fn(),
      findAll: jest.fn(),
    };
    uploadService = {
      storeIssueAttachment: jest.fn(() => ({
        filename: "1700000001-ffffee.png",
        originalName: "new.png",
        mimetype: "image/png",
        size: 4321,
      })),
      resolveIssueAttachment: jest.fn(() => "/private/path/1700000000-abcdef.png"),
    };
    const gateway = { broadcastIssueChange: jest.fn() };
    const notifications = { createForRole: jest.fn(async () => []), createForUsers: jest.fn(async () => []) };
    service = new IssuesService(repository as any, gateway as any, uploadService as any, notifications as any, {} as any);
  });

  it("allows the reporter to download an attachment", async () => {
    const result = await service.getAttachmentFile(42, "1700000000-abcdef.png", 10, UserRole.WORKER);
    expect(result.path).toContain("1700000000-abcdef.png");
    expect(result.mimetype).toBe("image/png");
  });

  it("allows a supervisor and an admin", async () => {
    await expect(
      service.getAttachmentFile(42, "1700000000-abcdef.png", 2, UserRole.SUPERVISOR),
    ).resolves.toBeTruthy();
    await expect(
      service.getAttachmentFile(42, "1700000000-abcdef.png", 1, UserRole.ADMIN),
    ).resolves.toBeTruthy();
  });

  it("allows a farmer to view farm issue photos once past the onboarding gate", async () => {
    await expect(
      service.getAttachmentFile(42, "1700000000-abcdef.png", 6, UserRole.FARMER),
    ).resolves.toBeTruthy();
  });

  it("denies an unrelated worker", async () => {
    await expect(
      service.getAttachmentFile(42, "1700000000-abcdef.png", 99, UserRole.WORKER),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("returns 404 for an unknown attachment name", async () => {
    await expect(
      service.getAttachmentFile(42, "nope.png", 10, UserRole.WORKER),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it("attaches a photo for the reporter and rejects other workers", async () => {
    const file = { path: "/tmp/upload.png", filename: "x.png", originalname: "x.png", mimetype: "image/png", size: 10 } as any;
    const result = await service.addAttachment(42, file, 10, UserRole.WORKER);
    expect(result.attachment.filename).toBe("1700000001-ffffee.png");
    expect(repository.addAttachment).toHaveBeenCalled();

    await expect(
      service.addAttachment(42, file, 99, UserRole.WORKER),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("rejects a missing file before touching storage", async () => {
    await expect(
      service.addAttachment(42, undefined as any, 10, UserRole.WORKER),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(uploadService.storeIssueAttachment).not.toHaveBeenCalled();
  });
});
