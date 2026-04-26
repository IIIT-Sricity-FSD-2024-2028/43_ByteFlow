import { Module, forwardRef } from "@nestjs/common";
import { InspectionsController } from "./inspections.controller";
import { InspectionsService } from "./inspections.service";
import { InspectionsRepository } from "./inspections.repository";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [
    forwardRef(() => CommonModule),
  ],
  controllers: [InspectionsController],
  providers: [InspectionsService, InspectionsRepository],
  exports: [InspectionsService, InspectionsRepository],
})
export class InspectionsModule {}