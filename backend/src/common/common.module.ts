import { Module, Global } from "@nestjs/common";
import { BroadcastGateway } from "./gateways/broadcast.gateway";
import { RolesGuard } from "./guards/roles.guard";
import { SessionService } from "./sessions/session.service";

@Global()
@Module({
  providers: [BroadcastGateway, RolesGuard, SessionService],
  exports: [BroadcastGateway, RolesGuard, SessionService],
})
export class CommonModule {}
