import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { VerificationsService } from "./verifications.service";
import { VerificationsController } from "./verifications.controller";
import { PrivateFileService } from "./private-file.service";
import { VerificationAuditService } from "./verification-audit.service";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";
import { SupervisorVerification } from "./entities/supervisor-verification.entity";
import { VerificationDocument } from "./entities/verification-document.entity";
import { VerificationSubmission } from "./entities/verification-submission.entity";
import { VerificationDocumentReview } from "./entities/verification-document-review.entity";
import { VerificationIdentityCheck } from "./entities/verification-identity-check.entity";
import { VerificationInfoRequest } from "./entities/verification-info-request.entity";
import { VerificationAuditLog } from "../verification-admin/entities/verification-audit-log.entity";
import { User } from "../users/entities/user.entity";
import { NotificationsModule } from "../notifications/notifications.module";
import { ReferenceModule } from "../reference/reference.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SupervisorVerification,
      VerificationDocument,
      VerificationSubmission,
      VerificationDocumentReview,
      VerificationIdentityCheck,
      VerificationInfoRequest,
      VerificationAuditLog,
      User,
    ]),
    forwardRef(() => UsersModule),
    forwardRef(() => CommonModule),
    forwardRef(() => ReferenceModule),
    NotificationsModule,
  ],
  controllers: [VerificationsController],
  providers: [
    VerificationsService,
    PrivateFileService,
    VerificationAuditService,
  ],
  exports: [
    VerificationsService,
    PrivateFileService,
    VerificationAuditService,
  ],
})
export class VerificationsModule {}
