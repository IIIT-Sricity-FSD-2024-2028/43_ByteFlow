import { Module, Global } from "@nestjs/common";
import { BroadcastGateway } from "./gateways/broadcast.gateway";
import { RolesGuard } from "./guards/roles.guard";

@Global()
@Module({
  providers: [BroadcastGateway, RolesGuard],
  exports: [BroadcastGateway, RolesGuard],
})
export class CommonModule {}
