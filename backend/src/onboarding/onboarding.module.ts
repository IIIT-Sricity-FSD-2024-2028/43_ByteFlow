import { Module } from "@nestjs/common";
import { OnboardingService } from "./onboarding.service";
import { OnboardingController } from "./onboarding.controller";
import { FarmerOnboardingGuard } from "./farmer-onboarding.guard";
import { PlansModule } from "../plans/plans.module";

@Module({
  imports: [PlansModule],
  controllers: [OnboardingController],
  providers: [OnboardingService, FarmerOnboardingGuard],
  exports: [OnboardingService, FarmerOnboardingGuard],
})
export class OnboardingModule {}
