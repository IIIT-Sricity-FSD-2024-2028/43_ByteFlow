import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { WorkerFarmerRequestsController } from "./worker-farmer-requests.controller";
import { WorkerFarmerRequestsService } from "./worker-farmer-requests.service";
import { WorkerFarmerRequest } from "./entities/worker-farmer-request.entity";
import { User } from "../users/entities/user.entity";

@Module({
  imports: [TypeOrmModule.forFeature([WorkerFarmerRequest, User])],
  controllers: [WorkerFarmerRequestsController],
  providers: [WorkerFarmerRequestsService],
  exports: [WorkerFarmerRequestsService],
})
export class WorkerFarmerRequestsModule {}
