import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { AdminController } from "./admin.controller";
import { AdminService } from "./admin.service";
import { UsersModule } from "../users/users.module";
import { User } from "../users/entities/user.entity";
import { AdminAuditLog } from "./entities/admin-audit-log.entity";
import { Escalation } from "./entities/escalation.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { Issue } from "../issues/entities/issue.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Crop } from "../crops/entities/crop.entity";
import { Task } from "../tasks/entities/task.entity";
import { Resource } from "../resources/entities/resource.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { TechnicalError } from "../technical-errors/entities/technical-error.entity";
import { OperationalIncident } from "../operations/entities/operational-incident.entity";
import { OperationalAlert } from "../operations/entities/operational-alert.entity";
import { SystemError } from "../operations/entities/system-error.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([
      User,
      AdminAuditLog,
      Escalation,
      Farmer,
      SupervisorVerification,
      Issue,
      Payment,
      Crop,
      Task,
      Resource,
      Inspection,
      TechnicalError,
      OperationalIncident,
      OperationalAlert,
      SystemError,
    ]),
    UsersModule,
  ],
  controllers: [AdminController],
  providers: [AdminService],
  exports: [AdminService],
})
export class AdminModule {}
