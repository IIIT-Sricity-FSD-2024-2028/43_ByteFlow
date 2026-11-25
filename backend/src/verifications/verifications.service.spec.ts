import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from "@nestjs/common";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UsersService } from "../users/users.service";
import { VerificationsService } from "./verifications.service";
import { SupervisorVerification } from "./entities/supervisor-verification.entity";
import { VerificationSubmission } from "./entities/verification-submission.entity";
import { VerificationInfoRequest } from "./entities/verification-info-request.entity";

/**
 * Submission-path tests. The service is constructed with stubbed transaction
 * managers so the validation and state gates can be asserted without a
 * database; DB-backed behaviour is covered by the e2e suite.
 */
describe("VerificationsService.submitVerification", () => {
  const usersService = {
    getUserById: jest.fn(),
    getSupervisorWorkplace: jest.fn(),
    updateUser: jest.fn(),
  };
  const broadcastGateway = { broadcastUserChange: jest.fn() };
  const repository = {
    findOne: jest.fn(),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => ({ ...v, id: 1 })),
    find: jest.fn().mockResolvedValue([]),
  };
  const documentRepository = {
    find: jest.fn().mockResolvedValue([]),
    count: jest.fn().mockResolvedValue(0),
    save: jest.fn(),
    create: jest.fn((v) => v),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const submissionRepository = {
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn((v) => v),
    createQueryBuilder: jest.fn(),
  };
  const notifications = {
    create: jest.fn(async () => ({})),
    createForUsers: jest.fn(async () => []),
    createForRole: jest.fn(async () => []),
  };
  const audit = { log: jest.fn(), listForVerification: jest.fn(async () => []) };
  const infoRequestRepository = {
    findOne: jest.fn().mockResolvedValue(null),
    find: jest.fn().mockResolvedValue([]),
    create: jest.fn((v) => v),
    save: jest.fn(async (v) => v),
    update: jest.fn(),
  };
  const dataSource = { transaction: jest.fn() };

  const buildService = () =>
    new VerificationsService(
      usersService as unknown as UsersService,
      broadcastGateway as unknown as BroadcastGateway,
      repository as any,
      {} as any,
      documentRepository as any,
      submissionRepository as any,
      {} as any,
      {} as any,
      infoRequestRepository as any,
      null as any,
      dataSource as any,
      notifications as any,
      audit as any,
    );

  const validDto = () => ({
    personal: { dob: "1990-05-10", gender: "Female" },
    education: {
      degreeLevel: "UG" as const,
      program: "B.Sc. (Hons.) Agriculture",
      institutionId: 12,
      institutionName: "Punjab Agricultural University",
      state: "Punjab",
      graduationYear: 2012,
    },
    experience: {
      years: 5,
      employer: "AgriCorp",
      startDate: "2013-06-01",
    },
    certifications: [
      {
        type: "CCA" as const,
        issuer: "American Society of Agronomy",
        issueDate: "2018-03-15",
        expiryDate: "2030-03-14",
      },
    ],
    identity: {
      governmentIdType: "AADHAAR" as const,
      governmentIdNumber: "2345 6789 0123",
    },
    consent: { accepted: true, version: "2026-11" },
    documentIds: [1, 2, 3, 4, 5],
  });

  const allTypesDocs = () => [
    { id: 1, docType: "GOVERNMENT_ID", submissionId: null, verificationId: null },
    { id: 2, docType: "DEGREE_CERTIFICATE", submissionId: null, verificationId: null },
    { id: 3, docType: "CCA_CERTIFICATE", submissionId: null, verificationId: null },
    { id: 4, docType: "PASSPORT_PHOTO", submissionId: null, verificationId: null },
    { id: 5, docType: "LIVE_SELFIE", submissionId: null, verificationId: null },
  ];

  /** A transaction manager whose per-entity behaviour can be overridden. */
  let insertedSubmission: any = null;
  const stubTransaction = (options: {
    record?: any;
    submissionExists?: boolean;
    maxVersion?: number;
  } = {}) => {
    dataSource.transaction = jest.fn(async (fn: any) =>
      fn({
        getRepository: (entity: any) => {
          if (entity === SupervisorVerification) {
            return {
              findOne: jest.fn().mockResolvedValue(options.record ?? null),
              find: jest.fn().mockResolvedValue([]),
              create: jest.fn((v: any) => v),
              save: jest.fn(async (v: any) => ({ ...v, id: 1 })),
            };
          }
          if (entity === VerificationSubmission) {
            const queryBuilder: any = {
              select: jest.fn().mockReturnThis(),
              where: jest.fn().mockReturnThis(),
              getRawOne: jest
                .fn()
                .mockResolvedValue({ max: String(options.maxVersion ?? 0) }),
              insert: jest.fn().mockReturnThis(),
              into: jest.fn().mockReturnThis(),
              values: jest.fn((value: any) => {
                insertedSubmission = value;
                return queryBuilder;
              }),
              returning: jest.fn().mockReturnThis(),
              execute: jest
                .fn()
                .mockResolvedValue({ generatedMaps: [{ id: 99, version: 1 }] }),
            };
            return {
              findOne: jest
                .fn()
                .mockResolvedValue(options.submissionExists ? { id: 50 } : null),
              create: jest.fn((v: any) => v),
              createQueryBuilder: () => queryBuilder,
            };
          }
          if (entity === VerificationInfoRequest) {
            return { update: jest.fn() };
          }
          return {
            find: jest.fn().mockResolvedValue([]),
            update: jest.fn(),
          };
        },
      }),
    );
  };

  beforeEach(() => {
    jest.clearAllMocks();
    insertedSubmission = null;
    process.env.VERIFICATION_ID_HMAC_SECRET = "test-secret";
    usersService.getUserById.mockResolvedValue({
      id: 55,
      role: "Supervisor",
      name: "Test Supervisor",
      email: "s@example.com",
      phone: "9876543210",
    });
    usersService.getSupervisorWorkplace.mockResolvedValue({
      latitude: 15.8281234,
      longitude: 78.0373456,
      accuracyM: 12.5,
      address: "Plot 14, Market Road",
      locality: "Rampur",
      city: "Sricity",
      district: "Tirupati",
      state: "Andhra Pradesh",
      pinCode: "518001",
      source: "GPS",
      confirmed: true,
      setAt: new Date("2026-01-01T00:00:00Z"),
      serviceRadiusKm: 15,
      maxRadiusKm: 15,
      locationComplete: true,
      discoverable: true,
    });
    repository.findOne.mockResolvedValue(null);
    documentRepository.find.mockResolvedValue(allTypesDocs());
    submissionRepository.findOne.mockResolvedValue(null);
    stubTransaction();
  });

  // ---- validation boundaries ----

  it("rejects a submission with no consent", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.consent = { accepted: false, version: "2026-11" };
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(usersService.updateUser).not.toHaveBeenCalled();
  });

  it("rejects a date of birth in the future", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.personal.dob = "2099-01-01";
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an applicant younger than 18", async () => {
    const service = buildService();
    const dto: any = validDto();
    const justUnder18 = new Date();
    justUnder18.setFullYear(justUnder18.getFullYear() - 17);
    dto.personal.dob = justUnder18.toISOString().slice(0, 10);
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an applicant older than 70", async () => {
    const service = buildService();
    const dto: any = validDto();
    const tooOld = new Date();
    tooOld.setFullYear(tooOld.getFullYear() - 71);
    dto.personal.dob = tooOld.toISOString().slice(0, 10);
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects a graduation year in the future", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.education.graduationYear = new Date().getFullYear() + 2;
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects a graduation year earlier than DOB + 17", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.personal.dob = "2000-01-01";
    dto.education.graduationYear = 2012; // age 12 at graduation
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("requires a specialization for a PG qualification", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.education.degreeLevel = "PG";
    dto.education.program = "M.Sc. (Agriculture)";
    dto.education.specialization = "";
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects experience in excess of the years since graduation", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.education.graduationYear = new Date().getFullYear() - 2;
    dto.experience.years = 20;
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects experience greater than zero without an employer", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.experience = { years: 5 };
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an employment start date before graduation", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.education.graduationYear = 2012;
    dto.experience.startDate = "2010-01-01";
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an expired CCA certification", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.certifications[0].expiryDate = "2019-01-01";
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects a missing CCA certification", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.certifications = [
      {
        type: "ORGANIC_AGRICULTURE",
        issuer: "Some Board",
        issueDate: "2020-01-01",
      },
    ];
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects an invalid government ID number", async () => {
    const service = buildService();
    const dto: any = validDto();
    dto.identity.governmentIdNumber = "123";
    await expect(service.submitVerification(55, dto)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });

  it("rejects missing required documents", async () => {
    const service = buildService();
    documentRepository.find.mockResolvedValue([allTypesDocs()[0]]);
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects documents the caller does not own", async () => {
    const service = buildService();
    documentRepository.find.mockResolvedValue([]); // ownership filter excluded them
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it("rejects documents already attached to a previous submission", async () => {
    const service = buildService();
    documentRepository.find.mockResolvedValue(
      allTypesDocs().map((d) => ({ ...d, submissionId: 12 })),
    );
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  // ---- workflow state gates ----

  it("rejects a submission when the application is already pending", async () => {
    const service = buildService();
    stubTransaction({
      record: {
        id: 7,
        userId: 55,
        status: "PENDING_VERIFICATION",
        updatedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    });
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects a submission while under review", async () => {
    const service = buildService();
    stubTransaction({
      record: {
        id: 7,
        userId: 55,
        status: "UNDER_REVIEW",
        updatedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    });
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects a resubmission after approval", async () => {
    const service = buildService();
    stubTransaction({
      record: {
        id: 7,
        userId: 55,
        status: "VERIFIED",
        updatedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    });
    await expect(
      service.submitVerification(55, validDto() as any),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it("rejects a non-supervisor", async () => {
    const service = buildService();
    usersService.getUserById.mockResolvedValue({ id: 9, role: "Farmer" });
    await expect(
      service.submitVerification(9, validDto() as any),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it("accepts a fully valid first submission and records version 1", async () => {
    const service = buildService();
    const result = await service.submitVerification(55, validDto() as any);
    expect(result.status).toBe("PENDING_VERIFICATION");
    expect(result.currentSubmissionVersion).toBe(1);
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: "SUBMITTED", submissionVersion: 1 }),
      expect.anything(),
    );
    // The reviewed location is snapshotted on the immutable submission row.
    expect(insertedSubmission.workplace).toEqual(
      expect.objectContaining({
        latitude: 15.8281234,
        longitude: 78.0373456,
        accuracyM: 12.5,
        source: "GPS",
        confirmed: true,
      }),
    );
    expect(insertedSubmission.workplace.address).toEqual(
      expect.objectContaining({ district: "Tirupati", state: "Andhra Pradesh" }),
    );
  });

  it("rejects a submission until a confirmed farm/service location is saved", async () => {
    const service = buildService();
    usersService.getSupervisorWorkplace.mockResolvedValueOnce({
      latitude: null,
      longitude: null,
      accuracyM: null,
      address: null,
      locality: null,
      city: null,
      district: null,
      state: null,
      pinCode: null,
      source: null,
      confirmed: false,
      setAt: null,
      serviceRadiusKm: null,
      maxRadiusKm: 15,
      locationComplete: false,
      discoverable: false,
    });
    const error: any = await service
      .submitVerification(55, validDto() as any)
      .catch((err: any) => err);
    expect(error).toBeInstanceOf(BadRequestException);
    const response = error.getResponse();
    expect(response.fieldErrors.workplace).toMatch(/farm\/service location/i);
    expect(dataSource.transaction).not.toHaveBeenCalled();
  });

  it("creates version 2 when resubmitting from REJECTED", async () => {
    const service = buildService();
    stubTransaction({
      record: {
        id: 7,
        userId: 55,
        status: "REJECTED",
        currentSubmissionVersion: 1,
        updatedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
      maxVersion: 1,
    });
    const result = await service.submitVerification(55, validDto() as any);
    expect(result.currentSubmissionVersion).toBe(2);
  });

  it("returns the existing version when the idempotency key is replayed", async () => {
    const service = buildService();
    submitRepositoryFindOne();
    function submitRepositoryFindOne() {
      dataSource.transaction = jest.fn(async (fn: any) =>
        fn({
          getRepository: (entity: any) => {
            if (entity === SupervisorVerification) {
              return {
                findOne: jest.fn().mockResolvedValue({
                  id: 7,
                  userId: 55,
                  status: "INFO_REQUESTED",
                  currentSubmissionVersion: 2,
                  updatedAt: new Date(Date.now() - 10 * 60 * 1000),
                }),
                find: jest.fn().mockResolvedValue([]),
                create: jest.fn((v: any) => v),
                save: jest.fn(async (v: any) => v),
              };
            }
            if (entity === VerificationSubmission) {
              return {
                findOne: jest.fn().mockResolvedValue({ id: 50, version: 2 }),
                create: jest.fn((v: any) => v),
                createQueryBuilder: () => ({
                  select: jest.fn().mockReturnThis(),
                  where: jest.fn().mockReturnThis(),
                  getRawOne: jest.fn().mockResolvedValue({ max: "2" }),
                }),
              };
            }
            if (entity === VerificationInfoRequest) {
              return { update: jest.fn() };
            }
            return { find: jest.fn().mockResolvedValue([]), update: jest.fn() };
          },
        }),
      );
    }
    const dto: any = validDto();
    dto.idempotencyKey = "abc12345";
    const result = await service.submitVerification(55, dto);
    expect(result.currentSubmissionVersion).toBe(2);
    // A replayed submit must not push a second "submitted" notification.
    expect(notifications.createForRole).not.toHaveBeenCalled();
  });
});
