import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { TasksController } from "./tasks.controller";
import { TasksService } from "./tasks.service";
import { TasksRepository } from "./tasks.repository";
import { Task, TaskWorker } from "./entities/task.entity";
import { TaskTip } from "./entities/task-tip.entity";
import { TaskBoardController } from "./task-board.controller";
import { TaskBoardService } from "./task-board.service";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { User } from "../users/entities/user.entity";
import { CommonModule } from "../common/common.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [TypeOrmModule.forFeature([Task, TaskWorker, TaskTip, InspectionRequest, User]), forwardRef(() => CommonModule), OnboardingModule, NotificationsModule],
  controllers: [TasksController, TaskBoardController],
  providers: [TasksService, TasksRepository, TaskBoardService],
  exports: [TasksService, TasksRepository, TaskBoardService],
})
export class TasksModule {}
