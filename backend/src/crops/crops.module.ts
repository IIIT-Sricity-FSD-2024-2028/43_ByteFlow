import { Module, forwardRef } from "@nestjs/common";
import { CropsController } from "./crops.controller";
import { CropsService } from "./crops.service";
import { CropsRepository } from "./crops.repository";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [
    forwardRef(() => CommonModule),
  ],
  controllers: [CropsController],
  providers: [CropsService, CropsRepository],
  exports: [CropsService, CropsRepository],
})
export class CropsModule {}