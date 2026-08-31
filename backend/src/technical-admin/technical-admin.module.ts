import { Module } from "@nestjs/common";
import { TechnicalAdminController } from "./technical-admin.controller";
import { TechnicalAdminService } from "./technical-admin.service";
import { ApiMetricsService } from "./api-metrics.service";

@Module({
  controllers: [TechnicalAdminController],
  providers: [TechnicalAdminService, ApiMetricsService],
  exports: [TechnicalAdminService, ApiMetricsService],
})
export class TechnicalAdminModule {}
