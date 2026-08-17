import { Module } from "@nestjs/common";
import { AgribazaarController } from "./agribazaar.controller";
import { AgribazaarService } from "./agribazaar.service";

@Module({
  controllers: [AgribazaarController],
  providers: [AgribazaarService],
  exports: [AgribazaarService],
})
export class AgribazaarModule {}
