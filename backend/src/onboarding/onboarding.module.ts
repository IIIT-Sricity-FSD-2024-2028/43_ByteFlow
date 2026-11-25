import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OnboardingService } from "./onboarding.service";
import { OnboardingController } from "./onboarding.controller";
import { FarmerOnboardingGuard } from "./farmer-onboarding.guard";
import { PlansModule } from "../plans/plans.module";
import { FarmWeatherModule } from "../farm-weather/farm-weather.module";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Supervision]),
    PlansModule,
    FarmWeatherModule,
  ],
  controllers: [OnboardingController],
  providers: [OnboardingService, FarmerOnboardingGuard],
  exports: [OnboardingService, FarmerOnboardingGuard],
})
export class OnboardingModule {}
