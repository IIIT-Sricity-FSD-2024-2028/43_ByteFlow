import { Module } from "@nestjs/common";
import { AttendanceController } from "./attendance.controller";
import { AttendanceService } from "./attendance.service";
import { AttendanceRepository } from "./attendance.repository";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [OnboardingModule],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceRepository, BroadcastGateway],
  exports: [AttendanceService, AttendanceRepository],
})
export class AttendanceModule {}
