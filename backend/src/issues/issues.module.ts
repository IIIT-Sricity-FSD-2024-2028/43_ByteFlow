import { Module, forwardRef } from "@nestjs/common";
import { IssuesController } from "./issues.controller";
import { IssuesService } from "./issues.service";
import { IssuesRepository } from "./issues.repository";
import { CommonModule } from "../common/common.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { UploadModule } from "../upload/upload.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [forwardRef(() => CommonModule), OnboardingModule, UploadModule, NotificationsModule],
  controllers: [IssuesController],
  providers: [IssuesService, IssuesRepository],
  exports: [IssuesService, IssuesRepository],
})
export class IssuesModule {}
