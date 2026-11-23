import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Crop } from "../crops/entities/crop.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { FarmWeatherModule } from "../farm-weather/farm-weather.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { AssessmentService } from "./assessment.service";
import { CropPlanningController } from "./crop-planning.controller";
import { PLAN_ENTITIES } from "./entities/plan.entities";
import { REFERENCE_ENTITIES } from "./entities/reference.entities";
import { PlansService } from "./plans.service";
import { PlotsService } from "./plots.service";
import { ReferenceService } from "./reference.service";
import { SoilEstimateService } from "./soil/soil-estimate.service";
import { SoilGridsClient } from "./soil/soilgrids.client";

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Supervision, Crop, FarmLocation, ...REFERENCE_ENTITIES, ...PLAN_ENTITIES]),
    NotificationsModule,
    OnboardingModule,
    FarmWeatherModule,
  ],
  controllers: [CropPlanningController],
  providers: [ReferenceService, PlotsService, AssessmentService, PlansService, SoilEstimateService, SoilGridsClient],
  exports: [ReferenceService],
})
export class CropPlanningModule {}
