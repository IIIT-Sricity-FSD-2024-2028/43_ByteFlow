import { Injectable, ExecutionContext } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

@Injectable()
export class JwtAuthGuard extends AuthGuard("jwt") {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest();
    const authHeader = request.headers["authorization"];
    // If no Bearer token is provided, allow request to pass to RolesGuard which validates x-role & x-user-id
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return true;
    }
    return super.canActivate(context);
  }

  handleRequest(err: any, user: any, info: any, context: ExecutionContext) {
    const request = context?.switchToHttp()?.getRequest();
    // If JWT fails or is expired but header-based auth exists, fallback smoothly to RolesGuard
    if (request?.headers?.["x-role"] && request?.headers?.["x-user-id"]) {
      return user || null;
    }
    if (err || !user) {
      return null;
    }
    return user;
  }
}
