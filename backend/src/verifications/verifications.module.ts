import { Module, forwardRef } from "@nestjs/common";
import { VerificationsService } from "./verifications.service";
import { VerificationsController } from "./verifications.controller";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";

@Module({
  imports: [
    forwardRef(() => UsersModule),
    forwardRef(() => CommonModule),
  ],
  controllers: [VerificationsController],
  providers: [VerificationsService],
  exports: [VerificationsService],
})
export class VerificationsModule {}
