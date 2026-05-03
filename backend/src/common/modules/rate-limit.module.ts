import { Module, NestModule, MiddlewareConsumer } from "@nestjs/common";
import { RateLimitMiddleware } from "../middleware/rate-limit.middleware";

@Module({
  providers: [RateLimitMiddleware],
  exports: [RateLimitMiddleware],
})
export class RateLimitModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RateLimitMiddleware).forRoutes("*");
  }
}
