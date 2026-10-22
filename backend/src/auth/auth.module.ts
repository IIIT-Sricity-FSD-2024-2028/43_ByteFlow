import { Module, forwardRef } from "@nestjs/common";
import { PassportModule } from "@nestjs/passport";
import { AuthService } from "./auth.service";
import { AuthController } from "./auth.controller";
import { MailService } from "./mail.service";
import { JwtStrategy } from "./strategies/jwt.strategy";
import { LocalStrategy } from "./strategies/local.strategy";
import { UsersModule } from "../users/users.module";
import { JwtAuthModule } from "./jwt-auth.module";
import { SecurityEventsModule } from "../security-events/security-events.module";
import { AdminModule } from "../admin/admin.module";

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: "jwt" }),
    UsersModule,
    JwtAuthModule,
    SecurityEventsModule,
    forwardRef(() => AdminModule),
  ],
  controllers: [AuthController],
  providers: [AuthService, MailService, JwtStrategy, LocalStrategy],
  exports: [AuthService],
})
export class AuthModule {}
