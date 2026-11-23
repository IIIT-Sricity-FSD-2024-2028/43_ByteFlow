import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Crop } from "../crops/entities/crop.entity";
import { NotificationsModule } from "../notifications/notifications.module";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { FarmLocation } from "./entities/farm-location.entity";
import { WeatherWarning } from "./entities/weather-warning.entity";
import { FarmLocationService } from "./farm-location.service";
import { FarmWeatherController } from "./farm-weather.controller";
import { FarmWeatherService } from "./farm-weather.service";
import { CycloneFeed } from "./sources/cyclone.feed";
import { ForecastClient } from "./sources/forecast.client";
import { Geocoder } from "./sources/geocoder";
import { OfficialAlertsFeed } from "./sources/official-alerts.feed";
import { WeatherMonitorService } from "./weather-monitor.service";

@Module({
  imports: [
    TypeOrmModule.forFeature([User, Supervision, Crop, FarmLocation, WeatherWarning]),
    NotificationsModule,
  ],
  controllers: [FarmWeatherController],
  providers: [
    FarmLocationService,
    FarmWeatherService,
    WeatherMonitorService,
    Geocoder,
    ForecastClient,
    OfficialAlertsFeed,
    CycloneFeed,
  ],
  exports: [FarmLocationService],
})
export class FarmWeatherModule {}
