import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PlansController } from "./plans.controller";
import { PlansService } from "./plans.service";
import { Supervision } from "../supervisions/entities/supervision.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Supervision])],
  controllers: [PlansController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
