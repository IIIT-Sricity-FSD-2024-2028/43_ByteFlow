import { Module } from "@nestjs/common";
import { LeavesController } from "./leaves.controller";
import { LeavesService } from "./leaves.service";
import { LeavesRepository } from "./leaves.repository";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";

@Module({
  controllers: [LeavesController],
  providers: [LeavesService, LeavesRepository, BroadcastGateway],
  exports: [LeavesService, LeavesRepository],
})
export class LeavesModule {}
