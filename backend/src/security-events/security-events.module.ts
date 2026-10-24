import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SecurityEventsController } from "./security-events.controller";
import { SecurityEventsService } from "./security-events.service";
import { SecurityEventsRepository } from "./security-events.repository";
import { SecurityEvent } from "./entities/security-event.entity";

@Module({
  imports: [TypeOrmModule.forFeature([SecurityEvent])],
  controllers: [SecurityEventsController],
  providers: [SecurityEventsService, SecurityEventsRepository],
  exports: [SecurityEventsService],
})
export class SecurityEventsModule {}
