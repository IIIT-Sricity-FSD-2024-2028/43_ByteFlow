import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RatingProfile } from "./entities/rating-profile.entity";
import { RatingEvaluation } from "./entities/rating-evaluation.entity";
import { RatingTransaction } from "./entities/rating-transaction.entity";
import { RatingPenalty } from "./entities/rating-penalty.entity";
import { RatingConfiguration } from "./entities/rating-configuration.entity";
import { User } from "../users/entities/user.entity";
import { NotificationsModule } from "../notifications/notifications.module";
import { RatingProfilesService } from "./rating-profiles.service";
import { RatingConfigService } from "./rating-config.service";
import { RatingEngineService } from "./rating-engine.service";
import { RatingsService } from "./ratings.service";
import { RatingsController } from "./ratings.controller";
import { RatingsAdminController } from "./ratings-admin.controller";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      RatingProfile,
      RatingEvaluation,
      RatingTransaction,
      RatingPenalty,
      RatingConfiguration,
      User,
    ]),
    NotificationsModule,
  ],
  controllers: [RatingsController, RatingsAdminController],
  providers: [
    RatingProfilesService,
    RatingConfigService,
    RatingEngineService,
    RatingsService,
  ],
  exports: [
    RatingProfilesService,
    RatingConfigService,
    RatingEngineService,
    RatingsService,
  ],
})
export class RatingsModule {}
