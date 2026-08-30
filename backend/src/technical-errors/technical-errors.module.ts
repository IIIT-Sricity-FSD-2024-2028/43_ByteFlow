import { Module, forwardRef } from "@nestjs/common";
import { TechnicalErrorsController } from "./technical-errors.controller";
import { TechnicalErrorsService } from "./technical-errors.service";
import { TechnicalErrorsRepository } from "./technical-errors.repository";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [forwardRef(() => CommonModule)],
  controllers: [TechnicalErrorsController],
  providers: [TechnicalErrorsService, TechnicalErrorsRepository],
  exports: [TechnicalErrorsService],
})
export class TechnicalErrorsModule {}
