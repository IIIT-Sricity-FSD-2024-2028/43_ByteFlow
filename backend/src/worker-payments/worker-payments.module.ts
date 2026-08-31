import { Module, forwardRef } from "@nestjs/common";
import { WorkerPaymentsController } from "./worker-payments.controller";
import { WorkerPaymentsService } from "./worker-payments.service";
import { WorkerPaymentsRepository } from "./worker-payments.repository";

@Module({
  controllers: [WorkerPaymentsController],
  providers: [WorkerPaymentsService, WorkerPaymentsRepository],
  exports: [WorkerPaymentsService, WorkerPaymentsRepository],
})
export class WorkerPaymentsModule {}
