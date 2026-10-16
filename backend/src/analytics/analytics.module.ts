import { Module } from "@nestjs/common";
import { AnalyticsService } from "./analytics.service";
import { AnalyticsController } from "./analytics.controller";
import { FinanceModule } from "../finance/finance.module";
import { OnboardingModule } from "../onboarding/onboarding.module";
import { CropsModule } from "../crops/crops.module";
import { ResourcesModule } from "../resources/resources.module";
import { TasksModule } from "../tasks/tasks.module";
import { IssuesModule } from "../issues/issues.module";
import { InspectionsModule } from "../inspections/inspections.module";
import { SuggestionsModule } from "../suggestions/suggestions.module";

@Module({
  imports: [
    FinanceModule,
    OnboardingModule,
    CropsModule,
    ResourcesModule,
    TasksModule,
    IssuesModule,
    InspectionsModule,
    SuggestionsModule,
  ],
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
  exports: [AnalyticsService],
})
export class AnalyticsModule {}
