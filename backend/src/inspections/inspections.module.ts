import { Module, forwardRef } from "@nestjs/common";
import { InspectionsController } from "./inspections.controller";
import { InspectionsService } from "./inspections.service";
import { InspectionsRepository } from "./inspections.repository";
import { InspectionRequestService } from "./inspection-request.service";
import { InspectionRequestRepository } from "./inspection-request.repository";
import { CommonModule } from "../common/common.module";
import { UsersModule } from "../users/users.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { TasksModule } from "../tasks/tasks.module";

@Module({
  imports: [
    forwardRef(() => CommonModule),
    forwardRef(() => UsersModule),
    forwardRef(() => TasksModule),
    OnboardingModule,
  ],
  controllers: [InspectionsController],
  providers: [
    InspectionsService,
    InspectionsRepository,
    InspectionRequestService,
    InspectionRequestRepository,
  ],
  exports: [
    InspectionsService,
    InspectionsRepository,
    InspectionRequestService,
  ],
})
export class InspectionsModule {}
