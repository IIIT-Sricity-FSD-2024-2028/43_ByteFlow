import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { UsersService } from "../users/users.service";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { buildDisplayName } from "../users/name.utils";
import { SecurityEventsService } from "../security-events/security-events.service";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import { jwtSecret } from "./jwt.config";

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly securityEventsService: SecurityEventsService,
  ) {}

  async validateUser(emailOrPhone: string, password: string): Promise<User> {
    const users = await this.usersService.getAllUsers();
    const user = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === emailOrPhone.toLowerCase()) ||
        (u.phone && u.phone === emailOrPhone),
    );

    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const isPasswordValid = await bcrypt.compare(password, user.password || "");
    if (!isPasswordValid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    // Block login for pending accounts (e.g., supervisors awaiting approval)
    if (user.status === "pending") {
      throw new UnauthorizedException(
        "Your account is pending approval. Please wait for an admin to approve your registration.",
      );
    }

    // Block login for blocked accounts
    if (user.status === "blocked") {
      throw new UnauthorizedException(
        "Your account has been blocked. Please contact an administrator.",
      );
    }

    return user;
  }

  async login(
    emailOrPhone: string,
    password: string,
  ): Promise<{
    accessToken: string;
    user: {
      id: number;
      name: string;
      email: string;
      role: string;
      status?: string;
      farmerProfileCompleted?: boolean;
      farmerProfile?: any;
      assignedSupervisorId?: number | null;
      assignedFarmerId?: number | null;
    };
  }> {
    const user = await this.validateUser(emailOrPhone, password);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, jwtSecret(), {
      expiresIn: "24h",
    });

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        farmerProfileCompleted: user.farmerProfileCompleted === true,
        farmerProfile: user.farmerProfile || null,
        assignedSupervisorId: user.assignedSupervisorId || null,
        assignedFarmerId: user.assignedFarmerId || null,
      },
    };
  }

  async adminLogin(
    email: string,
    password: string,
    requestedRole: string,
  ): Promise<{
    accessToken: string;
    user: {
      id: number;
      name: string;
      email: string;
      role: string;
      status?: string;
    };
  }> {
    const user = await this.validateUser(email, password);

    if (user.role !== requestedRole) {
      throw new ForbiddenException(
        `Role mismatch. Your actual role is ${user.role}. Cannot login as ${requestedRole}.`,
      );
    }

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(payload, jwtSecret(), {
      expiresIn: "24h",
    });

    return {
      accessToken,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
    };
  }

  async register(data: {
    name?: string;
    firstName?: string;
    lastName?: string;
    email: string;
    password: string;
    phone?: string;
    phoneNumber?: string;
    role?: string;
    userType?: string;
    confirmPassword?: string;
  }): Promise<{ user: any; accessToken: string; message: string }> {
    const existingUsers = await this.usersService.getAllUsers();
    const existing = existingUsers.find(
      (u) => u.email && u.email.toLowerCase() === data.email.toLowerCase(),
    );

    if (existing) {
      throw new BadRequestException("Email already registered");
    }

    // Validate role: Prevent self-registration for privileged roles
    const requestedRole = data.role as UserRole;
    // Privileged roles that cannot self-register
    const PRIVILEGED_ROLES = [
      UserRole.ADMIN,
      UserRole.ADMIN1,
      UserRole.ADMIN2,
      UserRole.ADMIN3,
      UserRole.TECHNICAL_ADMIN,
      UserRole.SUPERVISOR_VERIFICATION_ADMIN,
      UserRole.OPERATIONS_ADMIN,
      UserRole.MASTER,
      UserRole.SUPERUSER,
    ];
    if (PRIVILEGED_ROLES.includes(requestedRole)) {
      throw new BadRequestException(
        `Self-registration as ${requestedRole} is not allowed`,
      );
    }

    const initialStatus =
      requestedRole === UserRole.SUPERVISOR ? "PENDING_VERIFICATION" : "active";

    const rawName = (data.name || "").trim();
    let fName = (data.firstName || "").trim();
    let lName = (data.lastName || "").trim();

    if (!fName && rawName) {
      const parts = rawName.split(/\s+/).filter(Boolean);
      fName = parts[0] || rawName;
      lName = parts.slice(1).join(" ");
    }

    const fullName = rawName
      ? rawName
      : lName
        ? `${fName} ${lName}`.trim()
        : fName;

    const user = await this.usersService.createUser({
      firstName: fName,
      lastName: lName,
      name: buildDisplayName(fName, lName, rawName) || fullName,
      email: data.email,
      password: data.password,
      phone: data.phone || data.phoneNumber || "",
      role: (data.role as any) || (data.userType as any) || UserRole.WORKER,
      status: initialStatus,
    } as any);

    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      jwtSecret(),
      { expiresIn: "24h" },
    );

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
        farmerProfileCompleted: user.farmerProfileCompleted === true,
      },
      accessToken: token,
      message: "Registration successful!",
    };
  }

  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      return jwt.verify(token, jwtSecret()) as unknown as JwtPayload;
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
  }
}
