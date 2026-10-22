import { Module } from "@nestjs/common";
import { FinanceController } from "./finance.controller";
import { FinanceService } from "./finance.service";
import { FinanceRepository } from "./finance.repository";

import { OnboardingModule } from "../onboarding/onboarding.module";
import { PdfModule } from "../common/pdf/pdf.module";

@Module({
  imports: [OnboardingModule, PdfModule],
  controllers: [FinanceController],
  providers: [FinanceService, FinanceRepository],
  exports: [FinanceService, FinanceRepository],
})
export class FinanceModule {}
