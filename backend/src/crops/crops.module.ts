import { Module, forwardRef } from "@nestjs/common";
import { CropsController } from "./crops.controller";
import { CropsService } from "./crops.service";
import { CropsRepository } from "./crops.repository";
import { CommonModule } from "../common/common.module";
import { MessagesModule } from "../messages/messages.module";
import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [
    forwardRef(() => CommonModule),
    forwardRef(() => MessagesModule),
    OnboardingModule,
  ],
  controllers: [CropsController],
  providers: [CropsService, CropsRepository],
  exports: [CropsService, CropsRepository],
})
export class CropsModule {}
