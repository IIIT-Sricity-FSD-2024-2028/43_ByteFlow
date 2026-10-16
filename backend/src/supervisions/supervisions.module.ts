import { Module } from "@nestjs/common";
import { SupervisionsController } from "./supervisions.controller";
import { SupervisionsService } from "./supervisions.service";
import { SupervisorApprovalGuard } from "../common/supervisors/supervisor-approval.guard";
import { PlansModule } from "../plans/plans.module";

@Module({
  imports: [PlansModule],
  controllers: [SupervisionsController],
  providers: [SupervisionsService, SupervisorApprovalGuard],
  exports: [SupervisionsService],
})
export class SupervisionsModule {}
