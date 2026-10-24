import { Global, Module } from "@nestjs/common";
import { ClockService } from "./clock.service";
import { RequestClockMiddleware } from "./request-clock.middleware";

@Global()
@Module({
  providers: [ClockService, RequestClockMiddleware],
  exports: [ClockService, RequestClockMiddleware],
})
export class ClockModule {}
