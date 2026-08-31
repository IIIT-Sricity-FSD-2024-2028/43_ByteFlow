import { Module, forwardRef } from "@nestjs/common";
import { WorkerPaymentsController } from "./worker-payments.controller";
import { WorkerPaymentsService } from "./worker-payments.service";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [OnboardingModule],
  controllers: [WorkerPaymentsController],
  providers: [WorkerPaymentsService, WorkerPaymentsRepository],
  exports: [WorkerPaymentsService, WorkerPaymentsRepository],
})
export class WorkerPaymentsModule {}
