import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { OperationsController } from "./operations.controller";
import { OperationsService } from "./operations.service";
import { SystemErrorsRepository } from "./system-errors.repository";
import { IncidentsRepository } from "./incidents.repository";
import { AlertsRepository } from "./alerts.repository";
import { OpsHealthService } from "./ops-health.service";
import { SystemError } from "./entities/system-error.entity";
import { OperationalIncident } from "./entities/operational-incident.entity";
import { OperationalAlert } from "./entities/operational-alert.entity";
import { Task } from "../tasks/entities/task.entity";
import { Issue } from "../issues/entities/issue.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { User } from "../users/entities/user.entity";
import { Crop } from "../crops/entities/crop.entity";
import { TasksModule } from "../tasks/tasks.module";
import { IssuesModule } from "../issues/issues.module";
import { InspectionsModule } from "../inspections/inspections.module";
import { FarmersModule } from "../farmers/farmers.module";
import { SupervisionsModule } from "../supervisions/supervisions.module";
import { WorkerFarmerRequestsModule } from "../worker-farmer-requests/worker-farmer-requests.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      SystemError,
      OperationalIncident,
      OperationalAlert,
      Task,
      Issue,
      Inspection,
      InspectionRequest,
      Supervision,
      WorkerFarmerRequest,
      User,
      Crop,
    ]),
    TasksModule,
    IssuesModule,
    InspectionsModule,
    FarmersModule,
    SupervisionsModule,
    WorkerFarmerRequestsModule,
    UsersModule,
  ],
  controllers: [OperationsController],
  providers: [
    OperationsService,
    SystemErrorsRepository,
    IncidentsRepository,
    AlertsRepository,
    OpsHealthService,
  ],
  exports: [
    OperationsService,
    SystemErrorsRepository,
    IncidentsRepository,
    AlertsRepository,
    OpsHealthService,
  ],
})
export class OperationsModule {}
