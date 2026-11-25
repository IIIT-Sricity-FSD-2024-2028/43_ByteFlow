import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector, ModuleRef } from "@nestjs/core";
import { UserRole } from "../enums/role.enum";
import { ROLES_KEY, STRICT_ROLES_KEY } from "../decorators/roles.decorator";
import { UsersService } from "../../users/users.service";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private moduleRef: ModuleRef,
  ) { }

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    let user = request.user;

    // Fallback: when JwtAuthGuard is not applied, populate user from
    // the x-role / x-user-id headers so header-based auth still works.
    if (!user) {
      const headerRole = (request.headers["x-role"] as string) || "";
      const headerUserId = (request.headers["x-user-id"] as string) || "";
      if (headerRole && headerUserId) {
        user = {
          role: headerRole,
          id: parseInt(headerUserId, 10),
          sub: parseInt(headerUserId, 10),
        };
        request.user = user;
      }
    }

    if (!user) {
      throw new UnauthorizedException("User not authenticated");
    }

    const userRole = user.role;
    const userId = user.id || user.sub;

    if (!userRole) {
      throw new UnauthorizedException("User role not found in token");
    }

    try {
      const usersService = this.moduleRef.get(UsersService, { strict: false });
      const dbUser = await usersService.getUserById(parseInt(userId, 10));

      if (!dbUser) {
        throw new ForbiddenException("User not found in database");
      }

      if (dbUser.role !== userRole) {
        throw new ForbiddenException(
          `Role mismatch. Your actual role is ${dbUser.role}.`,
        );
      }
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException("Failed to verify user role");
    }

    const hasRole = requiredRoles.includes(userRole as UserRole);

    // Endpoints that expose identity documents or review decisions declare
    // StrictRoles: there the requested role list is authoritative and the
    // admin-equivalence rule below must not widen it.
    const strict = this.reflector.getAllAndOverride<boolean>(STRICT_ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    let finalHasRole = hasRole;
    // Treat admin roles as equivalent to Superuser or Admin for authorization
    if (!finalHasRole && !strict) {
      const allAdminRoles = [
        UserRole.ADMIN,
        UserRole.ADMIN1,
        UserRole.ADMIN2,
        UserRole.ADMIN3,
        UserRole.SUPERUSER,
        UserRole.TECHNICAL_ADMIN,
        UserRole.SUPERVISOR_VERIFICATION_ADMIN,
        UserRole.OPERATIONS_ADMIN,
      ];
      if (allAdminRoles.includes(userRole as any)) {
        if (
          requiredRoles.includes(UserRole.SUPERUSER) ||
          requiredRoles.includes(UserRole.ADMIN)
        ) {
          finalHasRole = true;
        }
      }
    }

    if (!finalHasRole) {
      throw new ForbiddenException(
        `Access denied. Required roles: ${requiredRoles.join(", ")}`,
      );
    }

    return true;
  }
}
