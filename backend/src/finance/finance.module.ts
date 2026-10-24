import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FinanceController } from "./finance.controller";
import { FinanceService } from "./finance.service";
import { FinanceRepository } from "./finance.repository";
import { Finance } from "./entities/finance.entity";
import { User } from "../users/entities/user.entity";
import { WorkerPayment } from "../worker-payments/entities/worker-payment.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

import { OnboardingModule } from "../onboarding/onboarding.module";
import { PdfModule } from "../common/pdf/pdf.module";

@Module({
  imports: [TypeOrmModule.forFeature([Finance, User, WorkerPayment, Payment, Supervision]), OnboardingModule, PdfModule],
  controllers: [FinanceController],
  providers: [FinanceService, FinanceRepository],
  exports: [FinanceService, FinanceRepository],
})
export class FinanceModule {}
