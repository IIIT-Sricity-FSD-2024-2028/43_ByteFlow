import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
} from "@nestjs/common";
import { UsersService } from "../users/users.service";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { buildDisplayName } from "../users/name.utils";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
}

@Injectable()
export class AuthService {
  constructor(private readonly usersService: UsersService) {}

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
        "Your account is pending approval. Please wait for a superuser to approve your registration.",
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
    user: { id: number; name: string; email: string; role: string; status?: string };
  }> {
    const user = await this.validateUser(emailOrPhone, password);

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
    };

    const accessToken = jwt.sign(
      payload,
      process.env.JWT_SECRET || "byteflow-secret-key-change-in-production",
      {
        expiresIn: "24h",
      },
    );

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
    firstName: string;
    lastName?: string;
    email: string;
    password: string;
    phone?: string;
    role?: string;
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
    // Superusers cannot self-register
    if (requestedRole === UserRole.SUPERUSER) {
      throw new BadRequestException(
        "Self-registration as Superuser is not allowed",
      );
    }

    const initialStatus = requestedRole === UserRole.SUPERVISOR ? "PENDING_VERIFICATION" : "active";

    const user = await this.usersService.createUser({
      firstName: data.firstName,
      lastName: data.lastName,
      name: buildDisplayName(data.firstName, data.lastName),
      email: data.email,
      password: data.password,
      phone: data.phone || "",
      role: (data.role as any) || UserRole.WORKER,
      status: initialStatus,
    } as any);

    const token = jwt.sign(
      { sub: user.id, email: user.email, role: user.role },
      process.env.JWT_SECRET || "byteflow-secret-key-change-in-production",
      { expiresIn: "24h" },
    );

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        status: user.status,
      },
      accessToken: token,
      message: "Registration successful!",
    };
  }

  async verifyToken(token: string): Promise<JwtPayload> {
    try {
      return jwt.verify(
        token,
        process.env.JWT_SECRET || "byteflow-secret-key-change-in-production",
      ) as unknown as JwtPayload;
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
  }
}
