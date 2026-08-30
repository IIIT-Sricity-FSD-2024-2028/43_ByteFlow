import {
  Injectable,
  CanActivate,
  ExecutionContext,
  UnauthorizedException,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector, ModuleRef } from "@nestjs/core";
import { UserRole } from "../enums/role.enum";
import { ROLES_KEY } from "../decorators/roles.decorator";
import { UsersService } from "../../users/users.service";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private moduleRef: ModuleRef,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const userRole = request.headers["x-role"] as string;
    const userId = request.headers["x-user-id"] as string;

    if (!userRole) {
      throw new UnauthorizedException("Role header (x-role) is required");
    }

    if (!userId) {
      throw new UnauthorizedException(
        "User ID header (x-user-id) is required for authorization",
      );
    }

    try {
      const usersService = this.moduleRef.get(UsersService, { strict: false });
      const user = await usersService.getUserById(parseInt(userId, 10));

      if (!user) {
        throw new ForbiddenException("User not found in database");
      }

      if (user.role !== userRole) {
        throw new ForbiddenException(
          `Role mismatch. Your actual role is ${user.role}. Cannot impersonate ${userRole}.`,
        );
      }
    } catch (error) {
      if (error instanceof ForbiddenException) {
        throw error;
      }
      throw new UnauthorizedException("Failed to verify user role");
    }

    const hasRole = requiredRoles.includes(userRole as UserRole);

    let finalHasRole = hasRole;
    // Treat admin roles as equivalent to Superuser for authorization
    if (!finalHasRole && requiredRoles.includes(UserRole.SUPERUSER)) {
      const adminRoles = [
        UserRole.ADMIN1,
        UserRole.ADMIN2,
        UserRole.ADMIN3,
        UserRole.MASTER,
      ];
      if (adminRoles.includes(userRole as any)) {
        finalHasRole = true;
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
