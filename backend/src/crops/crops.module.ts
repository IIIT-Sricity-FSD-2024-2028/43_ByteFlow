import { Module, forwardRef } from "@nestjs/common";
import { CropsController } from "./crops.controller";
import { CropsService } from "./crops.service";
import { CropsRepository } from "./crops.repository";
import { CommonModule } from "../common/common.module";
import { MessagesModule } from "../messages/messages.module";

@Module({
  imports: [forwardRef(() => CommonModule), forwardRef(() => MessagesModule)],
  controllers: [CropsController],
  providers: [CropsService, CropsRepository],
  exports: [CropsService, CropsRepository],
})
export class CropsModule {}
