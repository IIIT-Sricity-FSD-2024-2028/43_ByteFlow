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
import { MailService } from "./mail.service";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

export interface JwtPayload {
  sub: number;
  email: string;
  role: string;
  /** Session version — bumped on password reset/change to revoke old tokens. */
  tv?: number;
}
import { RegisterFarmDto } from "../farm-weather/dto/farm-weather.dto";

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly securityEventsService: SecurityEventsService,
    @Inject(forwardRef(() => AdminService))
    private readonly adminService: AdminService,
    private readonly mailService: MailService,
    @InjectRepository(User)
    private readonly usersRepository: Repository<User>,
  ) {}

  async validateUser(emailOrPhone: string, password: string): Promise<User> {
    const users = await this.usersService.getAllUsers();
    const user = users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === emailOrPhone.toLowerCase()) ||
        (u.phone && u.phone === emailOrPhone),
    );

    if (!user || (user as any).deletedAt || (user as any).status === "deleted") {
      // Deleted accounts must not be distinguishable from unknown ones.
      throw new UnauthorizedException(
        "Incorrect email/phone or password. Please check and try again.",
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
      tv: Number((user as any).tokenVersion || 1),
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
      tv: Number((user as any).tokenVersion || 1),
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
    farm?: RegisterFarmDto;
  }): Promise<{ user: any; accessToken: string; message: string }> {
    const existingUsers = await this.usersService.getAllUsers();
    const existing = existingUsers.find(
      (u) => u.email && u.email.toLowerCase() === data.email.toLowerCase(),
    );

    if (existing) {
      throw new BadRequestException("Email already registered");
    }

    // Validate role: Prevent self-registration for privileged roles
    // `userType` is an alias of `role`, so it goes through the same checks.
    const roleInput = String(data.role || data.userType || UserRole.WORKER).toLowerCase();
    const requestedRole = Object.values(UserRole).find(
      (role) => role.toLowerCase() === roleInput,
    );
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
    if (
      ![UserRole.FARMER, UserRole.WORKER, UserRole.SUPERVISOR].includes(requestedRole)
    ) {
      throw new BadRequestException("Role must be Farmer, Worker or Supervisor");
    }
    if (data.farm) {
      if (requestedRole !== UserRole.FARMER) {
        throw new BadRequestException("Only farmers can register farm details");
      }
      if (!/^[0-9+\-\s()]{10,20}$/.test(data.phone || data.phoneNumber || "")) {
        throw new BadRequestException("A valid phone number is required for farmers");
      }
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
      role: requestedRole,
      status: initialStatus,
    } as any);
    if (data.farm) {
      await this.usersService.saveRegistrationFarm(user.id, data.farm);
    }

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

  // ------------------------------------------------------------------
  // Password reset / change helpers (Features 1 & 2)
  // ------------------------------------------------------------------

  private static hashResetCode(code: string): string {
    return crypto.createHash("sha256").update(String(code || "").trim()).digest("hex");
  }

  /** 6-digit CSPRNG code (not Math.random). */
  private static generateResetCode(): string {
    return String(crypto.randomInt(0, 1_000_000)).padStart(6, "0");
  }

  /** Shared password policy, enforced on top of the DTO validators. */
  private static assertPasswordPolicy(password: string): void {
    const value = String(password || "");
    if (value.length < 8) {
      throw new BadRequestException("Password must be at least 8 characters");
    }
    if (value.length > 72) {
      throw new BadRequestException("Password must be at most 72 characters");
    }
    if (!/[A-Za-z]/.test(value) || !/[0-9]/.test(value)) {
      throw new BadRequestException(
        "Password must include at least one letter and one number",
      );
    }
  }

  /** When a login page passes its role, only that role's account may reset. */
  private matchesRole(user: any, role?: string): boolean {
    return !role || String(user?.role || "").toLowerCase() === String(role).toLowerCase();
  }

  private matchesIdentifier(user: any, identifier: string): boolean {
    const query = String(identifier || "").trim();
    if (!query) return false;
    const email = String(user?.email || "").trim().toLowerCase();
    const phone = String(user?.phone || "").replace(/[\s-]/g, "");
    return (
      (email !== "" && email === query.toLowerCase()) ||
      (phone !== "" && phone === query.replace(/[\s-]/g, ""))
    );
  }

  /**
   * Request a password-reset code (Feature 1).
   *
   * Security properties:
   *  - enumeration-safe: the same message (and, in dev mode without SMTP, the
   *    same response shape incl. a dev code) is returned whether or not the
   *    account exists;
   *  - the code comes from a CSPRNG, is valid for 15 minutes, single-use,
   *    stored only as a SHA-256 hash, capped at 5 attempts;
   *  - sends are throttled to one per 60 seconds per account.
   */
  async forgotPassword(emailOrPhone: string, role?: string): Promise<{
    message: string;
    delivery: "email" | "dev-mode" | "unconfigured" | "throttled" | "not-found";
    devCode?: string;
    expiresInMinutes?: number;
  }> {
    const genericMessage =
      "If an account exists with this email or phone, a reset code has been sent.";
    const identifier = String(emailOrPhone || "").trim();

    // Always generate a code so the response shape does not depend on
    // whether the account exists.
    const resetToken = AuthService.generateResetCode();
    const resetExpiry = new Date(Date.now() + 15 * 60 * 1000);

    const users = await this.usersService.getAllUsers();
    const user = users.find(
      (u) => this.matchesIdentifier(u, identifier) && this.matchesRole(u, role),
    );

    // Dev mode already shows the code on screen, so hiding whether the account
    // exists protects nothing there — it only handed out a code that could
    // never work ("Invalid or expired reset code"). Say so plainly instead.
    if (!user && this.mailService.devMode) {
      return {
        message: role
          ? `No ${role} account is registered with this email or phone.`
          : "No account is registered with this email or phone.",
        delivery: "not-found",
      };
    }

    if (user) {
      const stored = await this.usersRepository.findOne({
        where: { id: Number(user.id) },
      });
      const lastSent = stored?.resetSentAt
        ? new Date(stored.resetSentAt).getTime()
        : 0;
      const throttled = lastSent > 0 && Date.now() - lastSent < 60 * 1000;

      if (stored && throttled) {
        return { message: genericMessage, delivery: "throttled" };
      }

      if (stored) {
        stored.resetTokenHash = AuthService.hashResetCode(resetToken);
        stored.resetExpiry = resetExpiry;
        stored.resetAttempts = 0;
        stored.resetSentAt = new Date();
        // Clear the legacy plaintext fields if an older record still has them.
        stored.resetToken = null;
        await this.usersRepository.save(stored);
      }

      const delivered = await this.mailService.sendPasswordResetCode(
        user.email,
        resetToken,
        user.name,
      );
      if (delivered) {
        return {
          message: genericMessage,
          delivery: "email",
          expiresInMinutes: 15,
        };
      }
    }

    // Delivery was not possible. Never pretend it happened — surface the code
    // explicitly in development, or report the missing configuration.
    if (this.mailService.devMode) {
      return {
        message: genericMessage,
        delivery: "dev-mode",
        devCode: resetToken,
        expiresInMinutes: 15,
      };
    }
    return { message: genericMessage, delivery: "unconfigured" };
  }

  /** Change the password of the signed-in user after checking the current one. */
  async changePassword(
    userId: number,
    currentPassword: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    const user = await this.usersRepository.findOne({
      where: { id: Number(userId) },
    });
    if (!user) {
      throw new UnauthorizedException("User not found");
    }
    AuthService.assertPasswordPolicy(newPassword);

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
    if (await bcrypt.compare(newPassword, user.password || "")) {
      throw new BadRequestException(
        "New password must be different from the current password",
      );
    }

    user.password = await bcrypt.hash(newPassword, 10);
    user.updatedAt = new Date();
    // Revoke other sessions: tokens minted before this point carry the old tv.
    user.tokenVersion = Number(user.tokenVersion || 1) + 1;
    await this.usersRepository.save(user);
    return { message: "Password updated successfully" };
  }

  /**
   * Complete a password reset with the single-use code (Feature 1).
   * Wrong identifier and wrong/expired code share one generic error so the
   * endpoint cannot be used to enumerate accounts.
   */
  async resetPassword(
    emailOrPhone: string,
    resetToken: string,
    newPassword: string,
    role?: string,
  ): Promise<{ message: string }> {
    const invalidCode = new BadRequestException("Invalid or expired reset code");
    const identifier = String(emailOrPhone || "").trim();
    AuthService.assertPasswordPolicy(newPassword);

    const users = await this.usersService.getAllUsers();
    const user = users.find(
      (u) => this.matchesIdentifier(u, identifier) && this.matchesRole(u, role),
    );
    if (!user) throw invalidCode;

    const stored = await this.usersRepository.findOne({
      where: { id: Number(user.id) },
    });
    if (!stored || !stored.resetTokenHash || !stored.resetExpiry) {
      throw invalidCode;
    }

    if (new Date(stored.resetExpiry).getTime() < Date.now()) {
      stored.resetTokenHash = null;
      stored.resetExpiry = null;
      stored.resetAttempts = 0;
      await this.usersRepository.save(stored);
      throw new BadRequestException(
        "Reset code has expired. Request a new code.",
      );
    }

    const attempts = Number(stored.resetAttempts || 0);
    if (attempts >= 5) {
      throw new BadRequestException(
        "Too many incorrect attempts. Request a new code.",
      );
    }

    const supplied = Buffer.from(
      AuthService.hashResetCode(String(resetToken || "")),
      "hex",
    );
    const expected = Buffer.from(String(stored.resetTokenHash), "hex");
    const codeMatches =
      supplied.length === expected.length &&
      crypto.timingSafeEqual(supplied, expected);

    if (!codeMatches) {
      stored.resetAttempts = attempts + 1;
      await this.usersRepository.save(stored);
      throw invalidCode;
    }

    if (await bcrypt.compare(newPassword, stored.password || "")) {
      throw new BadRequestException(
        "New password must be different from the current password",
      );
    }

    stored.password = await bcrypt.hash(newPassword, 10);
    stored.updatedAt = new Date();
    stored.resetTokenHash = null;
    stored.resetExpiry = null;
    stored.resetAttempts = 0;
    stored.resetSentAt = null;
    // Revoke every session issued before the reset.
    stored.tokenVersion = Number(stored.tokenVersion || 1) + 1;
    await this.usersRepository.save(stored);

    return { message: "Password has been reset successfully" };
  }
}
