import { Module } from "@nestjs/common";
import { FarmersController } from "./farmers.controller";
import { FarmersService } from "./farmers.service";
import { FarmersRepository } from "./farmers.repository";

@Module({
  controllers: [FarmersController],
  providers: [FarmersService, FarmersRepository],
  exports: [FarmersService, FarmersRepository],
})
export class FarmersModule {}
