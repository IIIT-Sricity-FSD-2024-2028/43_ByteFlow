import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CropsController } from "./crops.controller";
import { CropsService } from "./crops.service";
import { CropsRepository } from "./crops.repository";
import { Crop } from "./entities/crop.entity";
import { User } from "../users/entities/user.entity";
import { CommonModule } from "../common/common.module";
import { MessagesModule } from "../messages/messages.module";
import { OnboardingModule } from "../onboarding/onboarding.module";

@Module({
  imports: [
    TypeOrmModule.forFeature([Crop, User]),
    forwardRef(() => CommonModule),
    forwardRef(() => MessagesModule),
    OnboardingModule,
  ],
  controllers: [CropsController],
  providers: [CropsService, CropsRepository],
  exports: [CropsService, CropsRepository],
})
export class CropsModule {}
