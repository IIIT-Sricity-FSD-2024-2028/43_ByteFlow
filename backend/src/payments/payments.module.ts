import { Module, forwardRef } from "@nestjs/common";
import { PaymentsService } from "./payments.service";
import { PaymentsController } from "./payments.controller";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { UploadModule } from "../upload/upload.module";

@Module({
  imports: [
    forwardRef(() => UsersModule),
    forwardRef(() => CommonModule),
    NotificationsModule,
    UploadModule,
  ],
  controllers: [PaymentsController],
  providers: [PaymentsService],
  exports: [PaymentsService],
})
export class PaymentsModule {}
