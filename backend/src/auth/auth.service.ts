import {
  Injectable,
  Inject,
  forwardRef,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { UsersService } from "../users/users.service";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import { buildDisplayName } from "../users/name.utils";
import { SecurityEventsService } from "../security-events/security-events.service";
import { AdminService } from "../admin/admin.service";
import * as bcrypt from "bcryptjs";
import * as jwt from "jsonwebtoken";
import * as crypto from "crypto";
import { jwtSecret } from "./jwt.config";
import { inMemoryStore, saveStore } from "../common/data-store";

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
    @Inject(forwardRef(() => AdminService))
    private readonly adminService: AdminService,
  ) {}

  async validateUser(emailOrPhone: string, password: string): Promise<User> {
    const users = await this.usersService.getAllUsers();
    const user = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === emailOrPhone.toLowerCase()) ||
        (u.phone && u.phone === emailOrPhone),
    );

    if (!user) {
      // Tell the person the account doesn't exist so they can register,
      // rather than a generic wrong-credentials message.
      throw new UnauthorizedException(
        "User not registered. Please check your email/phone or register first.",
      );
    }

    const isPasswordValid = await bcrypt.compare(password, user.password || "");
    if (!isPasswordValid) {
      throw new UnauthorizedException(
        "Incorrect email/phone or password. Please check and try again.",
      );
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

    // Fire-and-forget audit log for login
    this.adminService
      .logAudit({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        action: "USER_LOGIN",
        targetType: "Session",
        targetId: String(user.id),
        result: "SUCCESS",
      })
      .catch(() => {});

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

    // Fire-and-forget audit log for admin login
    this.adminService
      .logAudit({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        action: "ADMIN_LOGIN",
        targetType: "Session",
        targetId: String(user.id),
        result: "SUCCESS",
      })
      .catch(() => {});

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

    // Fire-and-forget audit log for registration
    this.adminService
      .logAudit({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        action: "USER_REGISTERED",
        targetType: "User",
        targetId: String(user.id),
        result: "SUCCESS",
        metadata: { role: user.role },
      })
      .catch(() => {});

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

  /**
   * Find the stored user row for a reset by email or phone. When the request
   * comes from a role's login page, only an account with that role matches.
   */
  private findResetAccount(emailOrPhone: string, role?: string): any {
    const value = String(emailOrPhone || "").trim();
    const phone = value.replace(/\s/g, "");
    return (inMemoryStore.users || []).find(
      (u: any) =>
        ((u.email && u.email.toLowerCase() === value.toLowerCase()) ||
          (u.phone && u.phone === phone)) &&
        (!role || u.role === role),
    );
  }

  async forgotPassword(
    emailOrPhone: string,
    role?: string,
  ): Promise<{ message: string; resetToken?: string; expiresAt?: string }> {
    const message =
      "If an account exists with this email/phone, a reset code has been sent.";
    const user = this.findResetAccount(emailOrPhone, role);
    if (!user) {
      return { message };
    }

    // No 0/O or 1/I/L, so the code can't be misread when typed back in.
    const alphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
    const resetToken = Array.from(
      crypto.randomBytes(8),
      (b) => alphabet[b % alphabet.length],
    ).join("");
    const resetExpiry = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    user.resetToken = resetToken;
    user.resetExpiry = resetExpiry;
    user.resetAttempts = 0;
    await saveStore();

    // No mail/SMS service yet, so the code is returned for the page to show.
    return { message, resetToken, expiresAt: resetExpiry };
  }

  /** Change the password of the signed-in user after checking the current one. */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const user = (inMemoryStore.users || []).find(
      (u: any) => Number(u.id) === Number(userId),
    );
    if (!user) {
      throw new UnauthorizedException("User not found");
    }
    // 400 rather than 401: the session is fine, only the typed password is wrong.
    const matches = await bcrypt.compare(currentPassword, user.password || "");
    if (!matches) {
      throw new BadRequestException("Current password is incorrect");
    }
    if (currentPassword === newPassword) {
      throw new BadRequestException(
        "New password must be different from the current password",
      );
    }
    user.password = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date();
    await saveStore();
    return { message: "Password updated successfully" };
  }

  async resetPassword(
    emailOrPhone: string,
    resetToken: string,
    newPassword: string,
    role?: string,
  ): Promise<{ message: string }> {
    const user = this.findResetAccount(emailOrPhone, role);
    if (!user || !user.resetToken) {
      throw new BadRequestException(
        "No reset was requested for this account. Please request a new code.",
      );
    }

    if (!user.resetExpiry || new Date(user.resetExpiry) < new Date()) {
      user.resetToken = null;
      user.resetExpiry = null;
      await saveStore();
      throw new BadRequestException(
        "Reset code has expired. Please request a new code.",
      );
    }

    if (user.resetToken !== String(resetToken || "").trim().toUpperCase()) {
      // A code is only 8 characters, so stop guessing after a few tries.
      user.resetAttempts = (user.resetAttempts || 0) + 1;
      if (user.resetAttempts >= 5) {
        user.resetToken = null;
        user.resetExpiry = null;
        user.resetAttempts = 0;
        await saveStore();
        throw new BadRequestException(
          "Too many wrong codes. Please request a new code.",
        );
      }
      await saveStore();
      throw new BadRequestException("Invalid reset code");
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.resetToken = null;
    user.resetExpiry = null;
    user.resetAttempts = 0;
    user.updatedAt = new Date();
    await saveStore();

    this.adminService
      .logAudit({
        actorId: user.id,
        actorRole: user.role,
        actorEmail: user.email,
        action: "PASSWORD_RESET",
        targetType: "User",
        targetId: String(user.id),
        result: "SUCCESS",
      })
      .catch(() => {});

    return { message: "Password has been reset successfully" };
  }
}
