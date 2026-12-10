import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { farmAccess } from '../supervision/access';
import { AuditService } from '../audit/audit.service';
import { canSignIn } from '../rbac/access.guard';
import { RbacService } from '../rbac/rbac.service';
import { Role } from '../rbac/roles';
import { AccountStatus, User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { LoginDto, RegisterDto } from './auth.dto';
import { verifyPassword } from './password';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly rbac: RbacService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly db: DataSource,
  ) {}

  register(dto: RegisterDto, ip?: string) {
    const status = dto.role === Role.Supervisor ? AccountStatus.PendingVerification : AccountStatus.Active;
    return this.users.create({ ...dto, status }, (user, manager) =>
      this.audit.record(
        { action: 'user.registered', actor: user, target: { type: 'user', id: user.id }, details: { role: user.role, status }, ip },
        manager,
      ),
    );
  }

  async validate({ identifier, password }: LoginDto, ip?: string): Promise<User> {
    const user = await this.users.findForLogin(identifier);
    // The typed identifier is not recorded: people sometimes type a password into that box.
    const failed = (reason: string) =>
      this.audit.record({ action: 'auth.login_failed', target: user && { type: 'user', id: user.id }, details: { reason }, ip });
    if (!(await verifyPassword(password, user?.passwordHash)) || !user) {
      await failed('bad_credentials');
      throw new UnauthorizedException('Incorrect email/phone or password. Please check and try again.');
    }
    // Status is only disclosed to someone who knows the password.
    if (!canSignIn(user)) {
      await failed('account_' + user.status);
      throw new UnauthorizedException(
        user.status === AccountStatus.Pending
          ? 'Your account is pending approval. Please wait for an admin to approve your registration.'
          : 'Your account has been blocked. Please contact an administrator.',
      );
    }
    return user;
  }

  // What the client may know about its own account.
  async setPhone(user: User, phone: string) {
    const [taken] = await this.db.query('SELECT 1 FROM users WHERE phone = $1 AND id <> $2', [phone, user.id]);
    if (taken) throw new ConflictException('That phone number is already used by another account.');
    await this.db.query('UPDATE users SET phone = $2 WHERE id = $1', [user.id, phone]);
    return this.profile({ ...user, phone } as User);
  }

  async profile({ id, name, email, phone, role, status, farmerProfileCompleted, profileCompleted, verifiedUntil }: User) {
    const permissions = await this.rbac.permissionsFor({ id, role } as User);
    const access = role === Role.Farmer ? await farmAccess(this.db.manager, id) : 'none';
    const farmAccessUnlocked = access !== 'none';
    return { id, name, email, phone, role, status, farmerProfileCompleted, farmAccessUnlocked, farmReadOnly: access === 'readonly', profileCompleted,
      verified: Boolean(verifiedUntil && verifiedUntil > new Date()), permissions };
  }
}
