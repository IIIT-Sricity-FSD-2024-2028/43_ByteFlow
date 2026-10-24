import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { PaymentsService } from "./payments.service";
import { PaymentsController } from "./payments.controller";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { UploadModule } from "../upload/upload.module";
import { Payment } from "./entities/payment.entity";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Crop } from "../crops/entities/crop.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([Payment, User, Supervision, Crop]),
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
