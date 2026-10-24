import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { MessagesService } from "./messages.service";
import { MessagesController } from "./messages.controller";
import { MessagesRepository } from "./messages.repository";
import { Message } from "./entities/message.entity";
import { User } from "../users/entities/user.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";

import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [TypeOrmModule.forFeature([Message, User, Supervision]), OnboardingModule],
  controllers: [MessagesController],
  providers: [MessagesService, MessagesRepository],
  exports: [MessagesService],
})
export class MessagesModule {}
