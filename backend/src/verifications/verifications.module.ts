import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { VerificationsService } from "./verifications.service";
import { VerificationsController } from "./verifications.controller";
import { UsersModule } from "../users/users.module";
import { CommonModule } from "../common/common.module";
import { SupervisorVerification } from "./entities/supervisor-verification.entity";
import { User } from "../users/entities/user.entity";

@Module({
  imports: [
    TypeOrmModule.forFeature([SupervisorVerification, User]),
    forwardRef(() => UsersModule),
    forwardRef(() => CommonModule),
  ],
  controllers: [VerificationsController],
  providers: [VerificationsService],
  exports: [VerificationsService],
})
export class VerificationsModule {}
