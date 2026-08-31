import { Module } from "@nestjs/common";
import { SystemMonitorController } from "./system-monitor.controller";
import { SystemMonitorService } from "./system-monitor.service";
import { CommonModule } from "../common/common.module";
import { TechnicalErrorsModule } from "../technical-errors/technical-errors.module";

@Module({
  imports: [CommonModule, TechnicalErrorsModule],
  controllers: [SystemMonitorController],
  providers: [SystemMonitorService],
  exports: [SystemMonitorService],
})
export class SystemMonitorModule {}
