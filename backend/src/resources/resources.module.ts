import { Module, forwardRef } from "@nestjs/common";
import { ResourcesController } from "./resources.controller";
import { ResourcesService } from "./resources.service";
import { ResourcesRepository } from "./resources.repository";
import { CommonModule } from "../common/common.module";
import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [forwardRef(() => CommonModule), OnboardingModule],
  controllers: [ResourcesController],
  providers: [ResourcesService, ResourcesRepository],
  exports: [ResourcesService, ResourcesRepository],
})
export class ResourcesModule {}
