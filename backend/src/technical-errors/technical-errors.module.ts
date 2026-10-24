import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { TechnicalErrorsController } from "./technical-errors.controller";
import { TechnicalErrorsService } from "./technical-errors.service";
import { TechnicalErrorsRepository } from "./technical-errors.repository";
import { TechnicalError } from "./entities/technical-error.entity";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [TypeOrmModule.forFeature([TechnicalError]), forwardRef(() => CommonModule)],
  controllers: [TechnicalErrorsController],
  providers: [TechnicalErrorsService, TechnicalErrorsRepository],
  exports: [TechnicalErrorsService],
})
export class TechnicalErrorsModule {}
