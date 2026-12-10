import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { createHmac, randomInt } from 'crypto';
import { LessThan, MoreThan, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { MailService } from './mail.service';
import { PasswordReset } from './password-reset.entity';
import { verifyPassword } from './password';
import { SessionService } from './session.service';

const LIFETIME = 15 * 60_000;
const RESEND_AFTER = 60_000;
const ATTEMPTS = 5;
// One message for every failure, so the endpoint does not reveal which accounts exist.
const INVALID_CODE = 'Invalid or expired reset code. Request a new code if this keeps happening.';
const SAME_PASSWORD = 'New password must be different from the current password';

@Injectable()
export class PasswordService {
  constructor(
    @InjectRepository(PasswordReset) private readonly resets: Repository<PasswordReset>,
    private readonly users: UsersService,
    private readonly sessions: SessionService,
    private readonly mail: MailService,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  // Keyed, so a copy of the database alone cannot be used to guess six digits.
  private hash(code: string) {
    return createHmac('sha256', this.config.getOrThrow<string>('JWT_SECRET')).update(code).digest('hex');
  }

  async forgot(identifier: string, ip?: string) {
    const response = {
      message: 'If an account exists with this email or phone, a reset code has been sent.',
      delivery: this.mail.delivery,
      expiresInMinutes: LIFETIME / 60_000,
    };
    const user = await this.users.findForLogin(identifier);
    if (!user) return response;
    const last = await this.resets.findOneBy({ userId: user.id });
    if (last && Date.now() - last.sentAt.getTime() < RESEND_AFTER) return response;

    const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
    await this.resets.save({
      userId: user.id,
      codeHash: this.hash(code),
      expiresAt: new Date(Date.now() + LIFETIME),
      attempts: 0,
      sentAt: new Date(),
    });
    await this.mail.sendResetCode(user.email, code);
    await this.audit.record({ action: 'password.reset_requested', target: { type: 'user', id: user.id }, ip });
    return response;
  }

  async reset(identifier: string, code: string, password: string, ip?: string) {
    const user = await this.users.findForLogin(identifier);
    const target = user && ({ type: 'user', id: user.id } as const);
    const fail = async (message: string) => {
      await this.audit.record({ action: 'password.reset_failed', target, ip });
      return new BadRequestException(message);
    };
    if (!user) throw await fail(INVALID_CODE);
    // Counted in one UPDATE before comparing, so parallel guesses cannot exceed the limit.
    const counted = await this.resets.increment(
      { userId: user.id, attempts: LessThan(ATTEMPTS), expiresAt: MoreThan(new Date()) },
      'attempts',
      1,
    );
    const match = { userId: user.id, codeHash: this.hash(code) };
    if (!counted.affected || !(await this.resets.existsBy(match))) throw await fail(INVALID_CODE);
    if (await verifyPassword(password, user.passwordHash)) throw await fail(SAME_PASSWORD);
    // Deleting first makes the code single-use even when two requests race.
    if (!(await this.resets.delete(match)).affected) throw await fail(INVALID_CODE);

    await this.users.setPassword(user.id, password);
    await this.sessions.revokeAll(user.id);
    await this.audit.record({ action: 'password.reset_completed', actor: user, target, details: { sessionsRevoked: 'all' }, ip });
  }

  async change(actor: User, currentPassword: string, newPassword: string, ip?: string) {
    const { id: userId, email } = actor;
    const target = { type: 'user', id: userId } as const;
    const user = await this.users.findForLogin(email);
    // 400 rather than 401: the session is fine, only the typed password is wrong.
    if (!(await verifyPassword(currentPassword, user?.passwordHash))) {
      await this.audit.record({ action: 'password.change_failed', actor, target, ip });
      throw new BadRequestException('Current password is incorrect');
    }
    if (currentPassword === newPassword) throw new BadRequestException(SAME_PASSWORD);
    await this.users.setPassword(userId, newPassword);
    await this.resets.delete({ userId });
    await this.sessions.revokeAll(userId);
    await this.audit.record({ action: 'password.changed', actor, target, details: { sessionsRevoked: 'all other' }, ip });
  }
}
