import { Injectable, BadRequestException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { In, Repository } from "typeorm";
import { User } from "./entities/user.entity";
import { CreateUserDto } from "./dto/create-user.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserRole } from "../common/enums/role.enum";
import * as bcrypt from "bcryptjs";
import { buildDisplayName } from "./name.utils";
import { sanitizeUser } from "./user-sanitize.utils";
import { nextSessionVersion } from "../auth/session-version";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { farmerWorkerIds } from "../worker-farmer-requests/farmer-worker-ids";

const FULL_ADMIN_ROLES = [
  UserRole.SUPERUSER,
  UserRole.TECHNICAL_ADMIN,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  UserRole.OPERATIONS_ADMIN,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
];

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
  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
    @InjectRepository(Supervision)
    private readonly supervisions: Repository<Supervision>,
  ) {}

  async findAll(userId?: number, role?: UserRole): Promise<User[]> {
    let users: User[];
    if (role === undefined || FULL_ADMIN_ROLES.includes(role)) {
      users = await this.repository.find({ order: { id: "ASC" } });
    } else if (role === UserRole.SUPERVISOR) {
      users = await this.repository.find({
        where: [
          { assignedSupervisorId: userId },
          { role: UserRole.FARMER },
        ],
        order: { id: "ASC" },
      });
    } else if (role === UserRole.FARMER && userId) {
      const workerIds = await farmerWorkerIds(this.repository.manager, userId);
      users = workerIds.length
        ? await this.repository.find({
            where: { id: In(workerIds) },
            order: { id: "ASC" },
          })
        : [];
    } else {
      users = [];
    }
    return users.map(sanitizeUser);
  }

  // raw on purpose: auth.service bcrypt-compares against password
  async findAllUnfiltered(): Promise<User[]> {
    return this.repository.find();
  }

  /**
   * Server-side paginated list with search + filters.
   *
   * Scoping mirrors findAll(): admins see every account, a supervisor sees
   * their own farmers plus the farmer directory, a farmer sees only the
   * workers attached to them. Anything else gets an empty page rather than
   * an unfiltered dump.
   */
  async findPaged(
    userId: number | undefined,
    role: UserRole | undefined,
    opts: {
      page: number;
      limit: number;
      q?: string;
      role?: string;
      status?: string;
      excludeAdmin?: boolean;
    },
  ): Promise<{ items: User[]; total: number }> {
    const page = Math.max(1, Number(opts.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(opts.limit) || 20));
    const qb = this.repository.createQueryBuilder("u");

    if (role === UserRole.SUPERVISOR && userId) {
      qb.where(
        "(u.assigned_supervisor_id = :userId OR u.role = :farmerRole)",
        { userId, farmerRole: UserRole.FARMER },
      );
    } else if (role === UserRole.FARMER && userId) {
      const workerIds = await farmerWorkerIds(this.repository.manager, userId);
      if (!workerIds.length) return { items: [], total: 0 };
      qb.where("u.id IN (:...workerIds)", { workerIds });
    } else if (!role || FULL_ADMIN_ROLES.includes(role)) {
      // unrestricted within the admin console
    } else {
      return { items: [], total: 0 };
    }

    if (opts.role) qb.andWhere("u.role = :filterRole", { filterRole: opts.role });
    if (opts.status) qb.andWhere("u.status = :filterStatus", { filterStatus: opts.status });
    if (opts.excludeAdmin) qb.andWhere("u.role <> :adminRole", { adminRole: UserRole.ADMIN });
    if (opts.q) {
      qb.andWhere(
        "(u.name ILIKE :q OR u.email ILIKE :q OR u.phone ILIKE :q)",
        { q: `%${opts.q}%` },
      );
    }

    const total = await qb.getCount();
    const rows = await qb
      .orderBy("u.id", "ASC")
      .skip((page - 1) * limit)
      .take(limit)
      .getMany();
    return { items: rows.map(sanitizeUser), total };
  }

  async findById(id: number): Promise<User | null> {
    const user = await this.repository.findOne({ where: { id } });
    return user ? sanitizeUser(user) : null;
  }

  async findRawById(id: number): Promise<User | null> {
    return this.repository.findOne({ where: { id } });
  }

  async findByRole(
    role: string,
    userId?: number,
    roleType?: UserRole,
  ): Promise<User[]> {
    let users: User[];
    if (
      roleType === undefined ||
      FULL_ADMIN_ROLES.includes(roleType) ||
      roleType === UserRole.SUPERVISOR
    ) {
      users = await this.repository.find({ where: { role: role as any } });
    } else if (roleType === UserRole.WORKER) {
      if (role === UserRole.FARMER) {
        users = await this.repository.find({
          where: { role: UserRole.FARMER },
          order: { id: "ASC" },
        });
      } else {
        users = await this.repository.find({
          where: [
            { role: role as any, assignedFarmerId: userId },
            { role: role as any, createdBy: userId },
          ],
          order: { id: "ASC" },
        });
      }
    } else if (roleType === UserRole.FARMER && userId) {
      const workerIds = await farmerWorkerIds(this.repository.manager, userId);
      users = workerIds.length
        ? await this.repository.find({
            where: { id: In(workerIds), role: role as any },
            order: { id: "ASC" },
          })
        : [];
    } else if (userId) {
      users = await this.repository.find({
        where: [
          { role: role as any, assignedFarmerId: userId },
          { role: role as any, createdBy: userId },
        ],
        order: { id: "ASC" },
      });
    } else {
      users = [];
    }
    return users.map(sanitizeUser);
  }

  /**
   * Farmers with an ACTIVE supervision relationship with this supervisor.
   *
   * An active relationship exists only once the supervisor has accepted the
   * request: the accept path sets `users.assignedSupervisorId`, and this query
   * additionally unions farmers who hold an `accepted` supervision row.
   *
   * `pending` / `changes_requested` / `rejected` / `cancelled` / `expired`
   * requests are deliberately excluded — a submitted request is not a
   * relationship. Including them here was why a farmer appeared under the
   * supervisor's Farmers section the moment they sent a plan request.
   */
  async findBySupervisor(supervisorId: number): Promise<User[]> {
    const directFarmers = await this.repository.find({
      where: {
        role: UserRole.FARMER,
        assignedSupervisorId: supervisorId,
      },
    });

    const acceptedRows = await this.supervisions.find({
      where: { supervisorId, status: "accepted" as any },
      select: ["farmerId"],
    });
    const supervisedIds = [
      ...new Set(acceptedRows.map((s) => Number(s.farmerId))),
    ].filter((id) => Number.isFinite(id));
    const directIds = new Set(directFarmers.map((u) => Number(u.id)));
    const extraIds = supervisedIds.filter((id) => !directIds.has(id));
    const supervisedFarmers = extraIds.length
      ? await this.repository.find({
          where: { role: UserRole.FARMER, id: In(extraIds) },
        })
      : [];

    return [...directFarmers, ...supervisedFarmers].map(sanitizeUser);
  }

  async search(query: string): Promise<User[]> {
    const users = await this.repository
      .createQueryBuilder("u")
      .where("u.name ILIKE :q OR u.email ILIKE :q OR u.phone ILIKE :q", {
        q: `%${query}%`,
      })
      .orderBy("u.id", "ASC")
      .getMany();
    return users.map(sanitizeUser);
  }

  async create(dto: CreateUserDto, createdBy?: number): Promise<User> {
    if (dto.phone) {
      const existingPhone = await this.repository.findOne({
        where: { phone: dto.phone },
      });
      if (existingPhone) {
        throw new BadRequestException(
          "A user with this phone number already exists",
        );
      }
    }

    if (dto.email) {
      const existingEmail = await this.repository
        .createQueryBuilder("u")
        .where("lower(u.email) = lower(:email)", { email: dto.email })
        .getOne();
      if (existingEmail) {
        throw new BadRequestException("A user with this email already exists");
      }
    }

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

    const user = this.repository.create({
      name: buildDisplayName(fName, lName, dto.name) || calculatedName,
      firstName: fName,
      lastName: lName,
      phone: dto.phone,
      email: dto.email,
      role: dto.role,
      field: dto.field,
      status: (dto as any).status || "active",
      dailyWageRate: isWorker && Number.isFinite(Number((dto as any).dailyWageRate))
        ? Number((dto as any).dailyWageRate)
        : undefined,
      attendance: 0,
      tasks: 0,
      joinedDate: new Date().toISOString().split("T")[0],
      createdBy: createdBy || null,
      jobTitle: dto.jobTitle || null,
      skills: dto.skills || [],
      password: hashedPassword,
      assignedFarmerId: isWorker && createdBy ? createdBy : null,
    } as any);
    const saved = await this.repository.save(user);

    const safe = sanitizeUser(saved) as any;
    if (wasAutoGenerated) {
      safe.generatedPassword = rawPassword;
    }
    return safe;
  }

  async update(id: number, dto: UpdateUserDto): Promise<User> {
    const user = await this.repository.findOne({ where: { id } });
    if (!user) throw new Error(`User #${id} not found`);

    const updateData: any = { ...dto };
    if (dto.password) {
      updateData.password = await bcrypt.hash(dto.password, 10);
      // A new password signs out every existing session of this account.
      updateData.tokenVersion = nextSessionVersion(user.tokenVersion);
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

    // generatedPassword is a response-only field.
    delete updateData.generatedPassword;
    Object.assign(user, updateData);
    const saved = await this.repository.save(user);
    return sanitizeUser(saved);
  }

  async delete(id: number): Promise<boolean> {
    const result = await this.repository.delete({ id });
    return (result.affected || 0) > 0;
  }

  async getNextId(): Promise<number> {
    const row = await this.repository
      .createQueryBuilder("u")
      .select("COALESCE(MAX(u.id), 0)", "max")
      .getRawOne();
    return Number(row?.max || 0) + 1;
  }
}
