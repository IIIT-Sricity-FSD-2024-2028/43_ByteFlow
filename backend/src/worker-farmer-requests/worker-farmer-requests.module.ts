import { Module } from "@nestjs/common";
import { WorkerFarmerRequestsController } from "./worker-farmer-requests.controller";
import { WorkerFarmerRequestsService } from "./worker-farmer-requests.service";

@Module({
  controllers: [WorkerFarmerRequestsController],
  providers: [WorkerFarmerRequestsService],
  exports: [WorkerFarmerRequestsService],
})
export class WorkerFarmerRequestsModule {}
