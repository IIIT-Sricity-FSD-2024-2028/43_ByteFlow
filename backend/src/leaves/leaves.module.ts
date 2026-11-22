import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { LeavesController } from "./leaves.controller";
import { LeavesService } from "./leaves.service";
import { LeavesRepository } from "./leaves.repository";
import { Leave } from "./entities/leave.entity";
import { User } from "../users/entities/user.entity";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [TypeOrmModule.forFeature([Leave, User]), OnboardingModule],
  controllers: [LeavesController],
  providers: [LeavesService, LeavesRepository, BroadcastGateway],
  exports: [LeavesService, LeavesRepository],
})
export class LeavesModule {}
