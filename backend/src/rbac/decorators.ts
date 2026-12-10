import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Request } from 'express';
import { User } from '../users/user.entity';
import { Role } from './roles';

export type AuthRequest = Request & { user: User; sessionId: string };

// Every route must carry one of these. A route with none is refused.
export const Public = () => SetMetadata('public', true);
/** Any signed-in account that is not blocked, including ones awaiting verification or onboarding. */
export const SignedIn = () => SetMetadata('signedIn', true);
export const RequireRoles = (...roles: Role[]) => SetMetadata('roles', roles);
/** A role's own setup screens, before onboarding or verification has finished. */
export const DuringOnboarding = (...roles: Role[]) => SetMetadata('onboardingRoles', roles);
export const RequirePermission = (permission: string) => SetMetadata('permission', permission);

/** A farmer whose term has ended may still do this (settling wages for work already done). */
export const AllowReadOnly = () => SetMetadata('allowReadOnly', true);

export const CurrentUser = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().user);
export const SessionId = createParamDecorator((_: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthRequest>().sessionId);
