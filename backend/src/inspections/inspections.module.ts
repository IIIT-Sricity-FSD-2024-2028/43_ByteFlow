import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { InspectionsController } from "./inspections.controller";
import { InspectionsService } from "./inspections.service";
import { InspectionsRepository } from "./inspections.repository";
import { InspectionRequestService } from "./inspection-request.service";
import { InspectionRequestRepository } from "./inspection-request.repository";
import { Inspection } from "./entities/inspection.entity";
import { InspectionRequest } from "./entities/inspection-request.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { VisitQuotaService } from "./visit-quota.service";
import { CommonModule } from "../common/common.module";
import { UsersModule } from "../users/users.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { TasksModule } from "../tasks/tasks.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Inspection, InspectionRequest, Supervision]),
    forwardRef(() => CommonModule),
    forwardRef(() => UsersModule),
    forwardRef(() => TasksModule),
    OnboardingModule,
    NotificationsModule,
  ],
  controllers: [InspectionsController],
  providers: [
    InspectionsService,
    InspectionsRepository,
    InspectionRequestService,
    InspectionRequestRepository,
    VisitQuotaService,
  ],
  exports: [
    InspectionsService,
    InspectionsRepository,
    InspectionRequestService,
    VisitQuotaService,
  ],
})
export class InspectionsModule {}
