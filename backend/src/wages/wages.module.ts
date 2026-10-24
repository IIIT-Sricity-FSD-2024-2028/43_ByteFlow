import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WagesController } from "./wages.controller";
import { WagesService } from "./wages.service";
import { WagesRepository } from "./wages.repository";
import { Wage } from "./entities/wage.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [TypeOrmModule.forFeature([Wage]), OnboardingModule],
  controllers: [WagesController],
  providers: [WagesService, WagesRepository, BroadcastGateway],
  exports: [WagesService, WagesRepository],
})
export class WagesModule {}
