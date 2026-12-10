import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { CookieOptions, Request, Response } from 'express';
import { IsNull, LessThan, MoreThan, Not, Repository } from 'typeorm';
import { assertOwnership } from '../rbac/ownership';
import { Role } from '../rbac/roles';
import { farmAccess } from '../supervision/access';
import { Session } from './session.entity';

const COOKIE = 'farmops_session';

// A signed token in an HttpOnly cookie, backed by a database row so it can be revoked.
@Injectable()
export class SessionService {
  constructor(
    @InjectRepository(Session) private readonly sessions: Repository<Session>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  private cookieOptions(): CookieOptions {
    return { httpOnly: true, sameSite: 'lax', secure: this.config.get('NODE_ENV') === 'production', path: '/api' };
  }

  async start(userId: number, request: Request, response: Response) {
    // Signing in over an existing session (switching accounts) ends the old one.
    await this.revokeCurrent(request);
    await this.sessions.delete({ userId, expiresAt: LessThan(new Date()) });
    const maxAge = Number(this.config.get('SESSION_TTL_HOURS')) * 3600_000;
    const session = await this.sessions.save({
      userId,
      expiresAt: new Date(Date.now() + maxAge),
      userAgent: String(request.headers['user-agent'] ?? '').slice(0, 255),
    });
    const token = await this.jwt.signAsync({ sub: userId, sid: session.id }, { expiresIn: Math.floor(maxAge / 1000) });
    response.cookie(COOKIE, token, { ...this.cookieOptions(), maxAge });
  }

  // The live session for this request, or null if missing, forged, expired or revoked.
  async resolve(request: Request): Promise<Session | null> {
    const token = request.headers.cookie?.split('; ').find((part) => part.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
    if (!token) return null;
    let payload: { sub: number; sid: string };
    try {
      payload = await this.jwt.verifyAsync(token);
    } catch {
      return null;
    }
    const session = await this.sessions.findOne({
      where: { id: payload.sid, userId: payload.sub, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      relations: { user: true },
    });
    if (session?.user?.role === Role.Farmer) {
      const access = await farmAccess(this.sessions.manager, session.userId);
      session.user.farmAccessUnlocked = access !== 'none';
      session.user.farmReadOnly = access === 'readonly';
    }
    return session;
  }

  // Returns the session that was ended, if there was a live one.
  async end(request: Request, response: Response) {
    const session = await this.revokeCurrent(request);
    response.clearCookie(COOKIE, this.cookieOptions());
    return session;
  }

  list(userId: number) {
    return this.sessions.find({
      where: { userId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
  }

  async revokeOwn(userId: number, id: string) {
    const session = await this.sessions.findOneBy({ id });
    if (!session) throw new NotFoundException('Session not found');
    assertOwnership(userId, session.userId, 'Session not found');
    await this.revoke(id);
  }

  async revokeOthers(userId: number, keep: string) {
    await this.sessions.update({ userId, id: Not(keep), revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  async revokeAll(userId: number) {
    await this.sessions.update({ userId, revokedAt: IsNull() }, { revokedAt: new Date() });
  }

  private async revokeCurrent(request: Request) {
    const session = await this.resolve(request);
    if (session) await this.revoke(session.id);
    return session;
  }

  private async revoke(id: string) {
    await this.sessions.update({ id, revokedAt: IsNull() }, { revokedAt: new Date() });
  }
}
