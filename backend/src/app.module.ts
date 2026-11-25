import {
  Module,
  NestModule,
  MiddlewareConsumer,
  RequestMethod,
} from "@nestjs/common";
import { APP_FILTER, APP_INTERCEPTOR } from "@nestjs/core";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { DatabaseModule } from "./database/database.module";
import { SystemError } from "./operations/entities/system-error.entity";
import { ClockModule } from "./common/clock/clock.module";
import { RequestClockMiddleware } from "./common/clock/request-clock.middleware";
import { DatabaseExceptionFilter } from "./common/filters/database-exception.filter";
import { LoggingModule } from "./common/logging/logging.module";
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
import { WorkerPaymentsModule } from "./worker-payments/worker-payments.module";
import { PermissionsModule } from "./permissions/permissions.module";
import { WorkerFarmerRequestsModule } from "./worker-farmer-requests/worker-farmer-requests.module";
import { TechnicalErrorsModule } from "./technical-errors/technical-errors.module";
import { AdminModule } from "./admin/admin.module";
import { OperationsModule } from "./operations/operations.module";
import { SystemErrorsRepository } from "./operations/system-errors.repository";
import { VerificationAdminModule } from "./verification-admin/verification-admin.module";
import { ReferenceModule } from "./reference/reference.module";
import { SystemMonitorModule } from "./system-monitor/system-monitor.module";
import { TechnicalAdminModule } from "./technical-admin/technical-admin.module";
import { SecurityEventsModule } from "./security-events/security-events.module";
import { ResponseInterceptor } from "./common/interceptors/response.interceptor";
import { ApiMetricsInterceptor } from "./common/interceptors/api-metrics.interceptor";
import { ValidationExceptionFilter } from "./common/filters/validation-exception.filter";
import { RequestLoggingMiddleware } from "./common/middleware/request-logger.middleware";
import { UsersController } from "./users/users.controller";
import { TasksController } from "./tasks/tasks.controller";
import { CropsController } from "./crops/crops.controller";
import { PresenceController } from "./presence/presence.controller";
import { UploadModule } from "./upload/upload.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { TechnicalErrorsService } from "./technical-errors/technical-errors.service";
import { FileLoggerService } from "./common/logging/file-logger.service";
import { SecurityEventsService } from "./security-events/security-events.service";
import { ApiMetricsService } from "./technical-admin/api-metrics.service";
import { AuthIdentityMiddleware } from "./common/middleware/auth-identity.middleware";
import { FarmWeatherModule } from "./farm-weather/farm-weather.module";
import { CropPlanningModule } from "./crop-planning/crop-planning.module";
import { SupportModule } from "./support/support.module";
import { RatingsModule } from "./ratings/ratings.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    DatabaseModule,
    ClockModule,
    TypeOrmModule.forFeature([SystemError]),
    LoggingModule,
    UsersModule,
    RatingsModule,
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
    SecurityEventsModule,
    AuthModule,
    VerificationsModule,
    ReferenceModule,
    PlansModule,
    SupervisionsModule,
    RateLimitModule,
    PresenceModule,
    AgribazaarModule,
    AnalyticsModule,
    OnboardingModule,
    PaymentsModule,
    WorkerPaymentsModule,
    UploadModule,
    NotificationsModule,
    PermissionsModule,
    WorkerFarmerRequestsModule,
    TechnicalErrorsModule,
    AdminModule,
    OperationsModule,
    VerificationAdminModule,
    SystemMonitorModule,
    TechnicalAdminModule,
    SupportModule,
    FarmWeatherModule,
    CropPlanningModule,
  ],
  providers: [
    RequestLoggingMiddleware,
    SystemErrorsRepository,
    {
      provide: APP_INTERCEPTOR,
      useFactory: (metricsService: ApiMetricsService) =>
        new ApiMetricsInterceptor(metricsService),
      inject: [ApiMetricsService],
    },
    {
      provide: APP_INTERCEPTOR,
      useClass: ResponseInterceptor,
    },
    {
      provide: APP_FILTER,
      useClass: DatabaseExceptionFilter,
    },
    {
      provide: APP_FILTER,
      useFactory: (
        fileLogger,
        technicalErrorsService,
        securityEventsService,
        systemErrorsRepository,
      ) =>
        new ValidationExceptionFilter(
          fileLogger,
          technicalErrorsService,
          securityEventsService,
          systemErrorsRepository,
        ),
      inject: [
        FileLoggerService,
        TechnicalErrorsService,
        SecurityEventsService,
        SystemErrorsRepository,
      ],
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    // The request clock must wrap every handler before identity/authorization.
    consumer.apply(RequestClockMiddleware).forRoutes("*");

    // Must cover every route: identity headers are only trusted after this runs.
    consumer.apply(AuthIdentityMiddleware).forRoutes("*");

    consumer
      .apply(RequestLoggingMiddleware)
      .exclude({
        path: "presence/online",
        method: RequestMethod.GET,
      })
      .forRoutes(
        UsersController,
        TasksController,
        CropsController,
        PresenceController,
      );
  }
}
