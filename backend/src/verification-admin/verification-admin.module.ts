import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { VerificationAdminController } from "./verification-admin.controller";
import { VerificationAdminService } from "./verification-admin.service";
import { VerificationsModule } from "../verifications/verifications.module";
import { UsersModule } from "../users/users.module";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { VerificationSubmission } from "../verifications/entities/verification-submission.entity";
import { User } from "../users/entities/user.entity";
import { VerificationAuditLog } from "./entities/verification-audit-log.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupervisorVerification,
      VerificationSubmission,
      User,
      VerificationAuditLog,
    ]),
    forwardRef(() => VerificationsModule),
    forwardRef(() => UsersModule),
  ],
  controllers: [VerificationAdminController],
  providers: [VerificationAdminService],
  exports: [VerificationAdminService],
})
export class VerificationAdminModule {}
