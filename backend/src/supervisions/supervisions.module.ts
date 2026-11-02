import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SupervisionsController } from "./supervisions.controller";
import { SupervisionsService } from "./supervisions.service";
import { PlansModule } from "../plans/plans.module";
import { Supervision } from "./entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Supervision, User, SupervisorVerification]),
    PlansModule,
    NotificationsModule,
  ],
  controllers: [SupervisionsController],
  providers: [SupervisionsService],
  exports: [SupervisionsService],
})
export class SupervisionsModule {}
