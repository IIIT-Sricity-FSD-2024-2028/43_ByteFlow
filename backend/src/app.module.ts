import { Module } from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { UsersModule } from "./users/users.module";
import { FarmersModule } from "./farmers/farmers.module";
import { TasksModule } from "./tasks/tasks.module";
import { CropsModule } from "./crops/crops.module";
import { ResourcesModule } from "./resources/resources.module";
import { IssuesModule } from "./issues/issues.module";
import { AttendanceModule } from "./attendance/attendance.module";
import { WagesModule } from "./wages/wages.module";
import { LeavesModule } from "./leaves/leaves.module";
import { MessagesModule } from "./messages/messages.module";
import { InspectionsModule } from "./inspections/inspections.module";
import { SuggestionsModule } from "./suggestions/suggestions.module";
import { FinanceModule } from "./finance/finance.module";
import { CommonModule } from "./common/common.module";
import { AuthModule } from "./auth/auth.module";
import { VerificationsModule } from "./verifications/verifications.module";
import { PlansModule } from "./plans/plans.module";
import { SupervisionsModule } from "./supervisions/supervisions.module";
import { RateLimitModule } from "./common/modules/rate-limit.module";
import { PresenceModule } from "./presence/presence.module";
import { AgribazaarModule } from "./agribazaar/agribazaar.module";
import { AnalyticsModule } from "./analytics/analytics.module";
import { OnboardingModule } from "./onboarding/onboarding.module";
import { PaymentsModule } from "./payments/payments.module";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { ValidationExceptionFilter } from "./common/filters/validation-exception.filter";
import { BroadcastGateway } from "./common/gateways/broadcast.gateway";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    UsersModule,
    FarmersModule,
    TasksModule,
    CropsModule,
    ResourcesModule,
    IssuesModule,
    AttendanceModule,
    WagesModule,
     LeavesModule,
     MessagesModule,
      InspectionsModule,
     SuggestionsModule,
     FinanceModule,
    CommonModule,
    AuthModule,
    VerificationsModule,
    PlansModule,
    SupervisionsModule,
    RateLimitModule,
    PresenceModule,
    AgribazaarModule,
    AnalyticsModule,
    OnboardingModule,
    PaymentsModule,
  ],
  providers: [
    BroadcastGateway,
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: ValidationExceptionFilter,
    },
  ],
})
export class AppModule {}
