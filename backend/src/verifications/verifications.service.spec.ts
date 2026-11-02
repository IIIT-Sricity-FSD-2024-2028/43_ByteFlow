import { BadRequestException } from "@nestjs/common";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { UsersService } from "../users/users.service";
import { VerificationsService } from "./verifications.service";

describe("VerificationsService.submitVerification", () => {
  const usersService = {
    getUserById: jest.fn().mockResolvedValue({ id: 55, role: "Supervisor" }),
    updateUser: jest.fn(),
  };
  const broadcastGateway = {
    broadcastUserChange: jest.fn(),
  };
  const repository = {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn(),
    save: jest.fn(),
  };
  const service = new VerificationsService(
    usersService as unknown as UsersService,
    broadcastGateway as unknown as BroadcastGateway,
    repository as any,
    {} as any,
    {} as any,
    { create: jest.fn(async () => ({})), createForUsers: jest.fn(async () => []), createForRole: jest.fn(async () => []) } as any,
  );

  beforeEach(() => {
    jest.clearAllMocks();
    usersService.getUserById.mockResolvedValue({ id: 55, role: "Supervisor" });
  });

  it("rejects submissions without a CCA certificate", async () => {
    await expect(
      service.submitVerification(55, {
        documents: [],
        certifications: [],
        education: {
          highestQualification: "",
          institution: "",
          fieldOfStudy: "",
          graduationYear: "",
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(usersService.updateUser).not.toHaveBeenCalled();
  });

  it("rejects a CCA entry without an uploaded certificate document", async () => {
    await expect(
      service.submitVerification(55, {
        documents: [],
        certifications: [
          {
            name: "Certified Crop Advisor (CCA)",
            description: "",
            documentName: "",
            documentUrl: "",
          },
        ],
        education: {
          highestQualification: "",
          institution: "",
          fieldOfStudy: "",
          graduationYear: "",
        },
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    expect(usersService.updateUser).not.toHaveBeenCalled();
  });
});
