import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { NotificationsController } from "./notifications.controller";
import { NotificationsService } from "./notifications.service";
import { Notification } from "./entities/notification.entity";
import { User } from "../users/entities/user.entity";
import { Crop } from "../crops/entities/crop.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

@Module({
  imports: [TypeOrmModule.forFeature([Notification, User, Crop, Supervision])],
  controllers: [NotificationsController],
  providers: [NotificationsService],
  exports: [NotificationsService],
})
export class NotificationsModule {}
