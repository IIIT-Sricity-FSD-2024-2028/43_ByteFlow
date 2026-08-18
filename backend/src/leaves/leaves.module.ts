import { Module } from "@nestjs/common";
import { LeavesController } from "./leaves.controller";
import { LeavesService } from "./leaves.service";
import { LeavesRepository } from "./leaves.repository";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [OnboardingModule],
  controllers: [LeavesController],
  providers: [LeavesService, LeavesRepository, BroadcastGateway],
  exports: [LeavesService, LeavesRepository],
})
export class LeavesModule {}
