import { Module } from "@nestjs/common";
import { OperationsController } from "./operations.controller";
import { OperationsService } from "./operations.service";
import { TasksModule } from "../tasks/tasks.module";
import { IssuesModule } from "../issues/issues.module";
import { InspectionsModule } from "../inspections/inspections.module";
import { FarmersModule } from "../farmers/farmers.module";
import { SupervisionsModule } from "../supervisions/supervisions.module";
import { WorkerFarmerRequestsModule } from "../worker-farmer-requests/worker-farmer-requests.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [
    TasksModule,
    IssuesModule,
    InspectionsModule,
    FarmersModule,
    SupervisionsModule,
    WorkerFarmerRequestsModule,
    UsersModule,
  ],
  controllers: [OperationsController],
  providers: [OperationsService],
  exports: [OperationsService],
})
export class OperationsModule {}
