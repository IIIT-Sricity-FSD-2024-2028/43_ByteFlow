import { Module, Global } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { Crop } from "../crops/entities/crop.entity";
import { CropPlan } from "../crop-planning/entities/plan.entities";
import { User } from "../users/entities/user.entity";
import { BroadcastGateway } from "./gateways/broadcast.gateway";
import { RolesGuard } from "./guards/roles.guard";
import { LandService } from "./land/land.service";
import { SessionService } from "./sessions/session.service";

@Global()
@Module({
  imports: [TypeOrmModule.forFeature([User, CropPlan, Crop])],
  providers: [BroadcastGateway, RolesGuard, SessionService, LandService],
  exports: [BroadcastGateway, RolesGuard, SessionService, LandService],
})
export class CommonModule {}
