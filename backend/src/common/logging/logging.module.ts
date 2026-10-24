import { Global, Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { FileLoggerService } from "./file-logger.service";
import { SystemLoggingService } from "./system-logging.service";
import { SystemLogRecord } from "./entities/system-log.entity";
import { SystemEventRecord } from "./entities/system-event.entity";
import { ApiHealthRecord } from "./entities/api-health-record.entity";
import { SecurityEvent } from "../../security-events/entities/security-event.entity";

@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([
      SystemLogRecord,
      SystemEventRecord,
      ApiHealthRecord,
      SecurityEvent,
    ]),
  ],
  providers: [FileLoggerService, SystemLoggingService],
  exports: [FileLoggerService, SystemLoggingService],
})
export class LoggingModule {}
