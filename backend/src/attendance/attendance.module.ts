import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AttendanceController } from "./attendance.controller";
import { AttendanceService } from "./attendance.service";
import { AttendanceRepository } from "./attendance.repository";
import { Attendance } from "./entities/attendance.entity";
import { User } from "../users/entities/user.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Attendance, User]),
    OnboardingModule,
    NotificationsModule,
  ],
  controllers: [AttendanceController],
  providers: [AttendanceService, AttendanceRepository, BroadcastGateway],
  exports: [AttendanceService, AttendanceRepository],
})
export class AttendanceModule {}
