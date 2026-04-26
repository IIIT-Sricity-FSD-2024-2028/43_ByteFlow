import { Module, Global } from '@nestjs/common';
import { BroadcastGateway } from './gateways/broadcast.gateway';

@Global()
@Module({
  providers: [BroadcastGateway],
  exports: [BroadcastGateway],
})
export class CommonModule {}