import { TaskTip } from "../tasks/entities/task-tip.entity";
import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WorkerPaymentsController } from "./worker-payments.controller";
import { WorkerPaymentsService } from "./worker-payments.service";
import { WorkerPaymentsRepository } from "./worker-payments.repository";
import { WorkerPayment } from "./entities/worker-payment.entity";
import { User } from "../users/entities/user.entity";
import { Wage } from "../wages/entities/wage.entity";
import { Attendance } from "../attendance/entities/attendance.entity";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { PdfModule } from "../common/pdf/pdf.module";
import { NotificationsModule } from "../notifications/notifications.module";

@Module({
  imports: [TypeOrmModule.forFeature([WorkerPayment, User, Wage, Attendance, TaskTip]), OnboardingModule, PdfModule, NotificationsModule],
  controllers: [WorkerPaymentsController],
  providers: [WorkerPaymentsService, WorkerPaymentsRepository],
  exports: [WorkerPaymentsService, WorkerPaymentsRepository],
})
export class WorkerPaymentsModule {}
