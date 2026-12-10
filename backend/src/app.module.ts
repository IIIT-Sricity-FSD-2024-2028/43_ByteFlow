import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { CropsModule } from './crops/crops.module';
import { FarmOpsModule } from './farm-ops/farm-ops.module';
import { MessagingModule } from './messaging/messaging.module';
import { RatingsModule } from './ratings/ratings.module';
import { SupportModule } from './support/support.module';
import { OperationsModule } from './operations/operations.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { validateEnv } from './config/env.validation';
import { DatabaseModule } from './database/database.module';
import { FarmerModule } from './farmer/farmer.module';
import { PlacesModule } from './places/places.module';
import { SupervisionModule } from './supervision/supervision.module';
import { SupervisorModule } from './supervisor/supervisor.module';
import { WorkerModule } from './worker/worker';
import { HealthModule } from './health/health.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }), DatabaseModule, HealthModule, AuditModule, AuthModule, FarmerModule, PlacesModule, WorkerModule, SupervisorModule, SupervisionModule, CropsModule, FarmOpsModule, MessagingModule, RatingsModule, AnalyticsModule, SupportModule, OperationsModule],
})
export class AppModule {}
