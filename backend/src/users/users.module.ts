import { Module, forwardRef } from "@nestjs/common";
import { UsersController } from "./users.controller";
import { UsersService } from "./users.service";
import { UsersRepository } from "./users.repository";
import { CropsModule } from "../crops/crops.module";
import { TasksModule } from "../tasks/tasks.module";
import { IssuesModule } from "../issues/issues.module";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [
    forwardRef(() => CommonModule),
    forwardRef(() => CropsModule),
    forwardRef(() => TasksModule),
    forwardRef(() => IssuesModule),
  ],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService, UsersRepository],
})
export class UsersModule {}
