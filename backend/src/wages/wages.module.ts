import { Module } from "@nestjs/common";
import { WagesController } from "./wages.controller";
import { WagesService } from "./wages.service";
import { WagesRepository } from "./wages.repository";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [OnboardingModule],
  controllers: [WagesController],
  providers: [WagesService, WagesRepository, BroadcastGateway],
  exports: [WagesService, WagesRepository],
})
export class WagesModule {}
