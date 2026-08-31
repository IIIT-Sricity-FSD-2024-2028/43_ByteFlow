import { Module } from "@nestjs/common";
import { SecurityEventsController } from "./security-events.controller";
import { SecurityEventsService } from "./security-events.service";
import { SecurityEventsRepository } from "./security-events.repository";

@Module({
  controllers: [SecurityEventsController],
  providers: [SecurityEventsService, SecurityEventsRepository],
  exports: [SecurityEventsService],
})
export class SecurityEventsModule {}
