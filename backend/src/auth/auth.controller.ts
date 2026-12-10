import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Post, Put, Req, Res } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AuditService } from '../audit/audit.service';
import { CurrentUser, Public, SessionId, SignedIn } from '../rbac/decorators';
import { User } from '../users/user.entity';
import { ChangePasswordDto, IdentifierDto, LoginDto, PhoneDto, RegisterDto, ResetPasswordDto } from './auth.dto';
import { AuthService } from './auth.service';
import { PasswordService } from './password.service';
import { SessionService } from './session.service';

// Attempts per minute per address on credential endpoints.
const credentialLimit = { default: { ttl: 60_000, limit: () => Number(process.env.AUTH_RATE_LIMIT || 10) } };

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: SessionService,
    private readonly passwords: PasswordService,
    private readonly audit: AuditService,
  ) {}

  @Public() @Throttle(credentialLimit)
  @Post('register')
  @ApiOperation({ summary: 'Register a Farmer, Worker or Supervisor and sign in' })
  async register(@Body() dto: RegisterDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.auth.register(dto, req.ip);
    await this.sessions.start(user.id, req, res);
    return this.auth.profile(user);
  }

  @Public() @Throttle(credentialLimit)
  @Post('login') @HttpCode(200)
  @ApiOperation({ summary: 'Sign in; sets the session cookie' })
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const user = await this.auth.validate(dto, req.ip);
    await this.sessions.start(user.id, req, res);
    await this.audit.record({ action: 'auth.login_succeeded', actor: user, target: { type: 'user', id: user.id }, ip: req.ip });
    return this.auth.profile(user);
  }

  @Public() @Throttle(credentialLimit)
  @Post('forgot-password') @HttpCode(200)
  @ApiOperation({ summary: 'Send a 6-digit reset code' })
  forgot(@Body() dto: IdentifierDto, @Req() req: Request) {
    return this.passwords.forgot(dto.identifier, req.ip);
  }

  @Public() @Throttle(credentialLimit)
  @Post('reset-password') @HttpCode(200)
  @ApiOperation({ summary: 'Set a new password with a reset code; ends every session' })
  async reset(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    await this.passwords.reset(dto.identifier, dto.code, dto.newPassword, req.ip);
    return { message: 'Password has been reset successfully' };
  }

  @SignedIn() @ApiCookieAuth() @Throttle(credentialLimit)
  @Post('change-password') @HttpCode(200)
  @ApiOperation({ summary: 'Change password; ends other sessions' })
  async change(@Body() dto: ChangePasswordDto, @CurrentUser() user: User, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.passwords.change(user, dto.currentPassword, dto.newPassword, req.ip);
    // This device continues on a fresh session.
    await this.sessions.start(user.id, req, res);
    return { message: 'Password updated successfully' };
  }

  // Public so that signing out with a dead session still clears the cookie.
  @Public()
  @Post('logout') @HttpCode(200)
  @ApiOperation({ summary: 'Revoke the current session' })
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const session = await this.sessions.end(req, res);
    if (session?.user) {
      await this.audit.record({ action: 'auth.logout', actor: session.user, target: { type: 'session', id: session.id }, ip: req.ip });
    }
    return { signedOut: true };
  }

  @SignedIn() @ApiCookieAuth()
  @Get('me')
  @ApiOperation({ summary: 'The signed-in account' })
  me(@CurrentUser() user: User) {
    return this.auth.profile(user);
  }

  @SignedIn() @ApiCookieAuth()
  @Put('me/phone')
  @ApiOperation({ summary: 'Change the phone number on this account' })
  async phone(@CurrentUser() user: User, @Body() dto: PhoneDto, @Req() req: Request) {
    const profile = await this.auth.setPhone(user, dto.phone);
    await this.audit.record({ action: 'account.phone_changed', actor: user, target: { type: 'user', id: user.id }, ip: req.ip });
    return profile;
  }

  @SignedIn() @ApiCookieAuth()
  @Get('sessions')
  @ApiOperation({ summary: 'Active sessions for this account' })
  async list(@CurrentUser() user: User, @SessionId() current: string) {
    const sessions = await this.sessions.list(user.id);
    return sessions.map(({ id, createdAt, expiresAt, userAgent }) => ({ id, createdAt, expiresAt, userAgent, current: id === current }));
  }

  @SignedIn() @ApiCookieAuth()
  @Delete('sessions')
  @ApiOperation({ summary: 'Sign out everywhere else' })
  async revokeOthers(@CurrentUser() user: User, @SessionId() current: string, @Req() req: Request) {
    await this.sessions.revokeOthers(user.id, current);
    await this.audit.record({ action: 'session.revoked_others', actor: user, target: { type: 'user', id: user.id }, ip: req.ip });
    return { revoked: true };
  }

  @SignedIn() @ApiCookieAuth()
  @Delete('sessions/:id')
  @ApiOperation({ summary: 'Revoke one of your sessions' })
  async revoke(@CurrentUser() user: User, @Param('id', ParseUUIDPipe) id: string, @Req() req: Request) {
    await this.sessions.revokeOwn(user.id, id);
    await this.audit.record({ action: 'session.revoked', actor: user, target: { type: 'session', id }, ip: req.ip });
    return { revoked: true };
  }
}
