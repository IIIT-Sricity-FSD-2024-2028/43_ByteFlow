import { Injectable, BadRequestException } from "@nestjs/common";
import { User } from "./entities/user.entity";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { inMemoryStore, getNextId, saveStore } from "../common/data-store";
import { UserRole } from "../common/enums/role.enum";
import * as bcrypt from "bcryptjs";
import { buildDisplayName } from "./name.utils";
import { sanitizeUser } from "./user-sanitize.utils";

function generateDefaultPassword(length: number = 8): string {
  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
}

@Injectable()
export class UsersRepository {
  private UserRole = {
    SUPERUSER: "Superuser",
    TECHNICAL_ADMIN: "TechnicalAdmin",
    SUPERVISOR_VERIFICATION_ADMIN: "SupervisorVerificationAdmin",
    OPERATIONS_ADMIN: "OperationsAdmin",
    ADMIN: "Admin",
    ADMIN1: "Admin1",
    ADMIN2: "Admin2",
    ADMIN3: "Admin3",
    SUPERVISOR: "Supervisor",
    FARMER: "Farmer",
    WORKER: "Worker",
  };

  async findAll(userId?: number, role?: UserRole): Promise<User[]> {
    const fullAdminRoles = [
      UserRole.SUPERUSER,
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
    ];
    if (role === undefined || fullAdminRoles.includes(role)) {
      return [...inMemoryStore.users].map(sanitizeUser);
    }
    if (role === UserRole.SUPERVISOR) {
      return inMemoryStore.users
        .filter(
          (u) =>
            u.assignedSupervisorId === userId || u.role === UserRole.FARMER,
        )
        .map(sanitizeUser);
    }
    if (role === UserRole.FARMER && userId) {
      return inMemoryStore.users
        .filter(
          (u) =>
            (u.assignedFarmerId === userId || u.createdBy === userId) &&
            u.role === UserRole.WORKER,
        )
        .map(sanitizeUser);
    }
    return [];
  }

  // raw on purpose: auth.service bcrypt-compares against password (audit constraint)
  async findAllUnfiltered(): Promise<User[]> {
    return [...inMemoryStore.users];
  }

  async findById(id: number): Promise<User | null> {
    const user = inMemoryStore.users.find((u) => u.id === id) || null;
    return user ? sanitizeUser(user) : null;
  }

  async findByRole(
    role: string,
    userId?: number,
    roleType?: UserRole,
  ): Promise<User[]> {
    if (
      roleType === UserRole.ADMIN ||
      roleType === UserRole.SUPERVISOR
    ) {
      return inMemoryStore.users
        .filter((u) => u.role === role)
        .map(sanitizeUser);
    }
    if (roleType === UserRole.WORKER) {
      // Workers discovering farmers: return ALL farmers (for discovery)
      // Workers seeing other workers: return workers assigned to same farmer
      if (role === UserRole.FARMER) {
        return inMemoryStore.users
          .filter((u) => u.role === UserRole.FARMER)
          .map(sanitizeUser);
      }
      return inMemoryStore.users
        .filter(
          (u) =>
            u.role === role &&
            userId &&
            (u.assignedFarmerId === userId || u.createdBy === userId),
        )
        .map(sanitizeUser);
    }
    if (roleType === UserRole.FARMER && userId) {
      return inMemoryStore.users
        .filter(
          (u) =>
            u.role === role &&
            (u.assignedFarmerId === userId || u.createdBy === userId),
        )
        .map(sanitizeUser);
    }
    if (userId) {
      return inMemoryStore.users
        .filter(
          (u) =>
            u.role === role &&
            (u.assignedFarmerId === userId || u.createdBy === userId),
        )
        .map(sanitizeUser);
    }
    return [];
  }

  async findBySupervisor(supervisorId: number): Promise<User[]> {
    // Get farmers with direct assignedSupervisorId
    const directFarmers = inMemoryStore.users.filter(
      (u) =>
        u.role === this.UserRole.FARMER &&
        u.assignedSupervisorId === supervisorId,
    );

    // Also get farmers from supervisions table (those with pending/accepted supervision)
    const supervisions = inMemoryStore.supervisions || [];
    const supervisedFarmerIds = supervisions
      .filter((s: any) => Number(s.supervisorId) === Number(supervisorId))
      .map((s: any) => Number(s.farmerId));

    const supervisedFarmers = inMemoryStore.users.filter(
      (u) =>
        u.role === this.UserRole.FARMER &&
        supervisedFarmerIds.includes(Number(u.id)) &&
        !directFarmers.find((df) => df.id === u.id), // Avoid duplicates
    );

    return [...directFarmers, ...supervisedFarmers].map(sanitizeUser);
  }

  async search(query: string): Promise<User[]> {
    const q = query.toLowerCase();
    return inMemoryStore.users
      .filter(
        (u) =>
          u.name?.toLowerCase().includes(q) ||
          u.email?.toLowerCase().includes(q) ||
          u.phone?.includes(q),
      )
      .map(sanitizeUser);
  }

  async create(dto: CreateUserDto, createdBy?: number): Promise<User> {
    const existingPhone = inMemoryStore.users.find(
      (u) => u.phone === dto.phone,
    );
    if (existingPhone) {
      throw new BadRequestException(
        "A user with this phone number already exists",
      );
    }

    if (dto.email) {
      const existingEmail = inMemoryStore.users.find(
        (u) => u.email === dto.email,
      );
      if (existingEmail) {
        throw new BadRequestException("A user with this email already exists");
      }
    }

    const id = getNextId("users");
    const rawPassword = dto.password || generateDefaultPassword();
    const wasAutoGenerated = !dto.password;
    const hashedPassword = await bcrypt.hash(rawPassword, 10);
    const fName = (dto.firstName || "").trim();
    const lName = (dto.lastName || "").trim();
    const calculatedName = dto.name
      ? dto.name.trim()
      : lName
        ? `${fName} ${lName}`.trim()
        : fName;
    const isWorker = dto.role === UserRole.WORKER;
    const user: any = {
      id,
      name: buildDisplayName(fName, lName, dto.name) || calculatedName,
      firstName: fName,
      lastName: lName,
      phone: dto.phone,
      email: dto.email,
      role: dto.role,
      field: dto.field,
      status: (dto as any).status || "active",
      attendance: 0,
      tasks: 0,
      joinedDate: new Date().toISOString().split("T")[0],
      createdBy: createdBy || null,
      createdAt: new Date(),
      jobTitle: dto.jobTitle || null,
      skills: dto.skills || [],
      password: hashedPassword,
      assignedFarmerId: isWorker && createdBy ? createdBy : null,
    };
    inMemoryStore.users.push(user);
    await saveStore();

    // Return sanitized copy; attach plaintext password only to the response
    const safe = sanitizeUser(user) as any;
    if (wasAutoGenerated) {
      safe.generatedPassword = rawPassword;
    }
    return safe;
  }

  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const index = inMemoryStore.users.findIndex((u) => u.id === id);
    if (index === -1) throw new Error(`User #${id} not found`);

    const user = inMemoryStore.users[index];
    const updateData: any = { ...dto };
    // create() hashes passwords; without this an admin-set password was stored
    // as plain text and bcrypt login always failed for that user.
    if (dto.password) {
      updateData.password = await bcrypt.hash(dto.password, 10);
    } else {
      delete updateData.password;
    }
    if (dto.name) {
      updateData.name = dto.name.trim();
    } else if (dto.firstName !== undefined || dto.lastName !== undefined) {
      const f =
        dto.firstName !== undefined
          ? (dto.firstName || "").trim()
          : (user.firstName || "").trim();
      const l =
        dto.lastName !== undefined
          ? (dto.lastName || "").trim()
          : (user.lastName || "").trim();
      const nextLastName = l && l.toLowerCase() === f.toLowerCase() ? "" : l;
      updateData.firstName = f;
      updateData.lastName = nextLastName;
      updateData.name = buildDisplayName(f, nextLastName, user.name || "");
    }

    inMemoryStore.users[index] = { ...user, ...updateData };
    await saveStore();
    return sanitizeUser(inMemoryStore.users[index]);
  }

  async delete(id: number): Promise<boolean> {
    const index = inMemoryStore.users.findIndex((u) => u.id === id);
    if (index === -1) return false;
    inMemoryStore.users.splice(index, 1);
    await saveStore();
    return true;
  }

  async getNextId(): Promise<number> {
    return inMemoryStore.idCounters.users + 1;
  }
}
