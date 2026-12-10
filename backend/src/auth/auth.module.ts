import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminController } from '../admin/admin.controller';
import { AdminService } from '../admin/admin.service';
import { AccessGuard } from '../rbac/access.guard';
import { PermissionRecord, RolePermission, RoleRecord, UserPermission } from '../rbac/rbac.entity';
import { RbacService } from '../rbac/rbac.service';
import { User } from '../users/user.entity';
import { UsersService } from '../users/users.service';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MailService } from './mail.service';
import { PasswordReset } from './password-reset.entity';
import { PasswordService } from './password.service';
import { Session } from './session.entity';
import { SessionService } from './session.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Session, PasswordReset, RoleRecord, PermissionRecord, RolePermission, UserPermission]),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
        signOptions: { algorithm: 'HS256' },
        verifyOptions: { algorithms: ['HS256'] },
      }),
    }),
    ThrottlerModule.forRoot({ throttlers: [{ ttl: 60_000, limit: 100 }], errorMessage: 'Too many requests, please try again later.' }),
  ],
  controllers: [AuthController, AdminController],
  providers: [AdminService, 
    AuthService,
    SessionService,
    PasswordService,
    MailService,
    UsersService,
    RbacService,
    // Global and in this order: rate limit first, then authentication and authorization.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AccessGuard },
  ],
})
export class AuthModule {}
