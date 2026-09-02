import { Module, forwardRef } from "@nestjs/common";
import { VerificationAdminController } from "./verification-admin.controller";
import { VerificationAdminService } from "./verification-admin.service";
import { VerificationsModule } from "../verifications/verifications.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [
    forwardRef(() => VerificationsModule),
    forwardRef(() => UsersModule),
  ],
  controllers: [VerificationAdminController],
  providers: [VerificationAdminService],
  exports: [VerificationAdminService],
})
export class VerificationAdminModule {}
