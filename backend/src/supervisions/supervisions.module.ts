import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SupervisionsController } from "./supervisions.controller";
import { SupervisionsService } from "./supervisions.service";
import { NearbySupervisorsService } from "./nearby-supervisors.service";
import { PlansModule } from "../plans/plans.module";
import { Supervision } from "./entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { NotificationsModule } from "../notifications/notifications.module";
import { FarmWeatherModule } from "../farm-weather/farm-weather.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Supervision, User, SupervisorVerification]),
    PlansModule,
    NotificationsModule,
    // Provides FarmLocationService, which owns the authoritative farm position.
    forwardRef(() => FarmWeatherModule),
  ],
  controllers: [SupervisionsController],
  providers: [SupervisionsService, NearbySupervisorsService],
  exports: [SupervisionsService, NearbySupervisorsService],
})
export class SupervisionsModule {}
