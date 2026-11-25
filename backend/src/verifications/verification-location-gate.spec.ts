import { BadRequestException } from "@nestjs/common";
import { VerificationsService } from "./verifications.service";
import { REQUIRED_DOCUMENT_TYPES } from "./verification.constants";

/**
 * The location is a hard gate on approval. These tests isolate
 * getApprovalBlockers with the other gates satisfied so the only variable is
 * the supervisor's saved workplace.
 */
describe("VerificationsService — location approval gate", () => {
  const record: any = {
    id: 7,
    userId: 55,
    legacyRecord: false,
    status: "UNDER_REVIEW",
    currentSubmissionVersion: 1,
    degreeLevel: "UG",
    program: "B.Sc. (Hons.) Agriculture",
    graduationYear: 2015,
    dob: "1990-05-10",
    consentAccepted: true,
    certifications: [
      { type: "CCA", issuer: "American Society of Agronomy", issueDate: "2021-03-15" },
    ],
    duplicateFlags: [],
  };

  const usersService = { getSupervisorWorkplace: jest.fn() };
  const documentRepository = {
    find: jest.fn(async () =>
      REQUIRED_DOCUMENT_TYPES.map((docType, index) => ({
        id: index + 1,
        docType,
        submissionId: 50,
        verificationId: 7,
      })),
    ),
  };
  const submissionRepository = {
    findOne: jest.fn(async () => ({ id: 50, version: 1 })),
    find: jest.fn(async () => [{ id: 50, version: 1 }]),
  };
  const documentReviewRepository = { find: jest.fn(async () => []) };
  const identityCheckRepository = {
    findOne: jest.fn(async () => ({ photoMatchesId: true })),
  };

  const buildService = () =>
    new VerificationsService(
      usersService as any,
      {} as any,
      {} as any,
      {} as any,
      documentRepository as any,
      submissionRepository as any,
      documentReviewRepository as any,
      identityCheckRepository as any,
      {} as any,
      null as any,
      {} as any,
      {} as any,
      {} as any,
    );

  const completeWorkplace = {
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
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("blocks approval when the supervisor has no confirmed location", async () => {
    usersService.getSupervisorWorkplace.mockResolvedValue({
      ...completeWorkplace,
      latitude: null,
      longitude: null,
      confirmed: false,
      locationComplete: false,
    });
    const blockers = await buildService().getApprovalBlockers(record);
    expect(blockers).toEqual([
      expect.stringMatching(/farm\/service location/i),
    ]);
  });

  it("does not raise any blocker when the location is complete", async () => {
    usersService.getSupervisorWorkplace.mockResolvedValue(completeWorkplace);
    const blockers = await buildService().getApprovalBlockers(record);
    expect(blockers).toEqual([]);
  });

  it("approval still rejects with a readable error when the location is missing", async () => {
    usersService.getSupervisorWorkplace.mockResolvedValue({
      ...completeWorkplace,
      locationComplete: false,
    });

    const repo = {
      findOne: jest.fn(async () => ({ ...record })),
      save: jest.fn(async (v: any) => v),
    };
    const dataSource = {
      transaction: jest.fn(async (fn: any) =>
        fn({ getRepository: () => repo }),
      ),
    };
    const service = new VerificationsService(
      usersService as any,
      { broadcastUserChange: jest.fn() } as any,
      {} as any,
      {} as any,
      documentRepository as any,
      submissionRepository as any,
      documentReviewRepository as any,
      identityCheckRepository as any,
      {} as any,
      null as any,
      dataSource as any,
      { createForUsers: jest.fn() } as any,
      { log: jest.fn() } as any,
    );

    const error: any = await service
      .approveVerification(7, { id: 3, role: "SupervisorVerificationAdmin" })
      .catch((err: any) => err);
    expect(error).toBeInstanceOf(BadRequestException);
    expect(error.getResponse().blockers).toEqual([
      expect.stringMatching(/farm\/service location/i),
    ]);
    expect(repo.save).not.toHaveBeenCalled();
  });
});
