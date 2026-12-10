import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { AuditService } from '../audit/audit.service';
import { SessionService } from '../auth/session.service';
import { AccountStatus, User } from '../users/user.entity';
import { AuthRequest } from './decorators';
import { RbacService } from './rbac.service';
import { Role } from './roles';

export const canSignIn = (user: User) => user.status === AccountStatus.Active || user.status === AccountStatus.PendingVerification;
// Verification and onboarding must be complete before any role feature is usable.
const eligible = (user: User) => {
  if (user.status !== AccountStatus.Active) return false;
  // A farmer also needs unlocked farm access (supervisor and payment).
  if (user.role === Role.Farmer) return user.farmerProfileCompleted && user.farmAccessUnlocked;
  if (user.role === Role.Worker) return user.profileCompleted;
  if (user.role === Role.Supervisor) return Boolean(user.verifiedUntil && user.verifiedUntil > new Date());
  return true;
};
// A supervisor awaiting verification may still fill in the application.
const mayOnboard = ({ role, status }: User) => status === AccountStatus.Active || role === Role.Supervisor;

@Injectable()
export class AccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly sessions: SessionService,
    private readonly rbac: RbacService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthRequest>();
    this.checkOrigin(request);

    const meta = <T>(key: string) => this.reflector.getAllAndOverride<T>(key, [context.getHandler(), context.getClass()]);
    if (meta('public')) return true;

    const session = await this.sessions.resolve(request);
    if (!session?.user || !canSignIn(session.user)) throw new UnauthorizedException('Please sign in again.');
    request.user = session.user;
    request.sessionId = session.id;

    const roles = meta<Role[]>('roles');
    const permission = meta<string>('permission');
    const onboardingRoles = meta<Role[]>('onboardingRoles');
    if (onboardingRoles) {
      if (onboardingRoles.includes(session.user.role) && mayOnboard(session.user)) return true;
      return this.refuse(request, 'You do not have access to this.');
    }
    if (!roles && !permission) {
      if (meta('signedIn')) return true;
      throw new ForbiddenException('You do not have access to this.');
    }

    if (!eligible(session.user)) return this.refuse(request, 'Finish setting up your account to use this.');
    const denied =
      (roles && !roles.includes(session.user.role)) ||
      (permission && !(await this.rbac.permissionsFor(session.user)).includes(permission));
    if (denied) return this.refuse(request, 'You do not have access to this.');
    if (session.user.farmReadOnly && roles?.includes(Role.Farmer) && !['GET', 'HEAD'].includes(request.method) && !meta('allowReadOnly')) {
      throw new ForbiddenException('Your supervision term has ended, so the farm is read-only. Renew to continue.');
    }
    return true;
  }

  // Refused attempts on protected features are worth keeping.
  private async refuse(request: AuthRequest, message: string): Promise<never> {
    await this.audit.record({
      action: 'access.denied',
      actor: request.user,
      target: { type: 'route', id: `${request.method} ${request.route?.path ?? ''}`.slice(0, 80) },
      ip: request.ip,
    });
    throw new ForbiddenException(message);
  }

  // Cookies are sent automatically, so writes from unknown web origins are refused.
  private checkOrigin(request: AuthRequest) {
    const origin = request.headers.origin;
    if (!origin || ['GET', 'HEAD', 'OPTIONS'].includes(request.method)) return;
    const allowed = this.config.getOrThrow<string>('CORS_ORIGINS').split(',').map((o) => o.trim());
    if (!allowed.includes(origin) && origin !== `${request.protocol}://${request.headers.host}`) {
      throw new ForbiddenException('Requests from this origin are not allowed.');
    }
  }
}
