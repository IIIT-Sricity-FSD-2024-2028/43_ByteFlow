import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PermissionsService } from "./permissions.service";
import { PermissionsController } from "./permissions.controller";
import { UsersModule } from "../users/users.module";
import { RolePermission, UserPermission } from "./entities/permission.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([RolePermission, UserPermission]),
    forwardRef(() => UsersModule),
  ],
  controllers: [PermissionsController],
  providers: [PermissionsService],
  exports: [PermissionsService],
})
export class PermissionsModule {}
