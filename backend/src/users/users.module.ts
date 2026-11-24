import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
import { UsersRepository } from "./users.repository";
import { User } from "./entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { NotificationsModule } from "../notifications/notifications.module";
import { CropsModule } from "../crops/crops.module";
import { TasksModule } from "../tasks/tasks.module";
import { IssuesModule } from "../issues/issues.module";
import { InspectionsModule } from "../inspections/inspections.module";
import { CommonModule } from "../common/common.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { RatingsModule } from "../ratings/ratings.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      Supervision,
      Farmer,
      WorkerFarmerRequest,
      AdminAuditLog,
    ]),
    forwardRef(() => CommonModule),
    NotificationsModule,
    OnboardingModule,
    RatingsModule,
    forwardRef(() => CropsModule),
    forwardRef(() => TasksModule),
    forwardRef(() => IssuesModule),
    forwardRef(() => InspectionsModule),
  ],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
