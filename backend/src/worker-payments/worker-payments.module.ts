import { Module } from "@nestjs/common";
import { WorkerPaymentsController } from "./worker-payments.controller";
import { WorkerPaymentsService } from "./worker-payments.service";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { PdfModule } from "../common/pdf/pdf.module";

@Module({
  imports: [OnboardingModule, PdfModule],
  controllers: [WorkerPaymentsController],
  providers: [WorkerPaymentsService, WorkerPaymentsRepository],
  exports: [WorkerPaymentsService, WorkerPaymentsRepository],
})
export class WorkerPaymentsModule {}
