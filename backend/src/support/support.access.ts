import {
  ForbiddenException,
  Inject,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import { User } from "../users/entities/user.entity";
import { UserRole } from "../common/enums/role.enum";
import {
  SUPPORT_ADMIN_ROLES,
  SUPPORT_CUSTOMER_ROLES,
} from "./support.enums";
import { SUPPORT_REPOS, SupportRepos } from "./support.providers";

/** Identity handed to the support services by the controllers. */
export interface SupportActor {
  userId: number;
  role: string;
}

export interface ResolvedActor extends SupportActor {
  name: string;
  email?: string;
  status: string;
}

/**
 * Reads the identity that `AuthIdentityMiddleware` derived from the signed JWT
 * (the middleware overwrites `x-role`/`x-user-id`, so a hand-made header is
 * gone by the time we get here). Falls back to `request.user` from the
 * passport strategy.
 */
export function actorFromRequest(req: any): SupportActor {
  const user = req?.user || {};
  const rawId = user.id ?? user.sub ?? req?.headers?.["x-user-id"];
  const userId = Number(rawId);
  const role = String(user.role ?? req?.headers?.["x-role"] ?? "");
  return { userId: Number.isFinite(userId) ? userId : 0, role };
}

@Injectable()
export class SupportAccessService {
  constructor(@Inject(SUPPORT_REPOS) private readonly repos: SupportRepos) {}

  private isAccountActive(status?: string): boolean {
    const s = String(status || "active").toLowerCase();
    return s !== "blocked" && s !== "suspended" && s !== "deleted" && s !== "rejected";
  }

  isAdminRole(role: string): boolean {
    const r = String(role || "").toLowerCase();
    return (
      SUPPORT_ADMIN_ROLES.some((adm) => adm.toLowerCase() === r) ||
      r === "supervisorverificationadmin"
    );
  }

  isAgentRole(role: string): boolean {
    const r = String(role || "").toLowerCase();
    return (
      r === UserRole.CUSTOMER_CARE_AGENT.toLowerCase() ||
      r === UserRole.SUPERVISOR_VERIFICATION_ADMIN.toLowerCase() ||
      this.isAdminRole(role)
    );
  }

  isCustomerRole(role: string): boolean {
    const r = String(role || "").toLowerCase();
    return SUPPORT_CUSTOMER_ROLES.some((c) => c.toLowerCase() === r);
  }

  /**
   * Loads the caller from the database so status/role changes take effect
   * immediately, even for an already-issued JWT (contract §12.2).
   */
  async resolve(actor: SupportActor): Promise<ResolvedActor> {
    if (!actor?.userId) {
      throw new UnauthorizedException("User not authenticated");
    }
    const user = await this.repos.users.findOne({
      where: { id: Number(actor.userId) },
    });
    if (!user || user.deletedAt) {
      throw new UnauthorizedException("User not authenticated");
    }
    if (String(user.role).toLowerCase() !== String(actor.role).toLowerCase()) {
      throw new ForbiddenException(
        `Role mismatch. Your actual role is ${user.role}.`,
      );
    }
    return {
      userId: Number(user.id),
      role: String(user.role),
      name: user.name,
      email: user.email,
      status: String(user.status || "active"),
    };
  }

  /** Any support-authenticated caller (customer, agent or admin). */
  async resolveAny(actor: SupportActor): Promise<ResolvedActor> {
    const resolved = await this.resolve(actor);
    if (
      !this.isAdminRole(resolved.role) &&
      !this.isAgentRole(resolved.role) &&
      !this.isCustomerRole(resolved.role)
    ) {
      throw new ForbiddenException("Support is not available for your role");
    }
    return resolved;
  }

  /** Customer surface: Farmer/Worker/Supervisor only. */
  async resolveCustomer(actor: SupportActor): Promise<ResolvedActor> {
    const resolved = await this.resolve(actor);
    if (!this.isCustomerRole(resolved.role)) {
      throw new ForbiddenException("Only customers can use this endpoint");
    }
    return resolved;
  }

  /**
   * Agent surface: CustomerCareAgent, Verification Admin, or the support admin family.
   */
  async resolveAgent(actor: SupportActor): Promise<ResolvedActor> {
    const resolved = await this.resolve(actor);
    if (this.isAdminRole(resolved.role) || this.isAgentRole(resolved.role)) {
      if (!this.isAccountActive(resolved.status)) {
        throw new ForbiddenException("Your account is not active");
      }
      return resolved;
    }
    throw new ForbiddenException(
      "Only customer care agents or admins can use this endpoint",
    );
  }

  /** Support admin surface: Superuser + Admin/Admin1..3, Verification Admin. */
  async resolveAdmin(actor: SupportActor): Promise<ResolvedActor> {
    const resolved = await this.resolve(actor);
    if (!this.isAdminRole(resolved.role)) {
      throw new ForbiddenException(
        "Only superusers and admins can use this endpoint",
      );
    }
    if (!this.isAccountActive(resolved.status)) {
      throw new ForbiddenException("Your account is not active");
    }
    return resolved;
  }

  canReadTicketAsAgent(
    ticket: { assignedAgentId?: number | null },
    actor: SupportActor,
  ): boolean {
    if (this.isAdminRole(actor.role)) return true;
    return (
      ticket.assignedAgentId === null ||
      ticket.assignedAgentId === undefined ||
      Number(ticket.assignedAgentId) === actor.userId
    );
  }

  assertAgentCanRead(
    ticket: { assignedAgentId?: number | null },
    actor: SupportActor,
  ): void {
    if (!this.canReadTicketAsAgent(ticket, actor)) {
      throw new ForbiddenException("This ticket is assigned to another agent");
    }
  }

  assertCustomerOwns(ticket: { customerUserId: number }, actor: SupportActor): void {
    if (Number(ticket.customerUserId) !== actor.userId) {
      throw new ForbiddenException("You do not have access to this ticket");
    }
  }

  /** Agent/admin uploads may be internal; customers may only upload customer-visible files. */
  assertAttachmentVisibility(visibility: string, actor: SupportActor): void {
    if (visibility !== "CUSTOMER" && visibility !== "INTERNAL") {
      throw new ForbiddenException("Unknown attachment visibility");
    }
    if (visibility === "INTERNAL" && !this.isAdminRole(actor.role) && !this.isAgentRole(actor.role)) {
      throw new ForbiddenException(
        "Customers cannot upload internal attachments",
      );
    }
  }
}
