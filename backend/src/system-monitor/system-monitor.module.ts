import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SystemMonitorController } from "./system-monitor.controller";
import { SystemMonitorService } from "./system-monitor.service";
import { CommonModule } from "../common/common.module";
import { TechnicalErrorsModule } from "../technical-errors/technical-errors.module";
import { Task } from "../tasks/entities/task.entity";
import { Issue } from "../issues/entities/issue.entity";
import { SecurityEvent } from "../security-events/entities/security-event.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([Task, Issue, SecurityEvent]),
    CommonModule,
    TechnicalErrorsModule,
  ],
  controllers: [SystemMonitorController],
  providers: [SystemMonitorService],
  exports: [SystemMonitorService],
})
export class SystemMonitorModule {}
