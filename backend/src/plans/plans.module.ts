import { Module, forwardRef } from "@nestjs/common";
import { PlansController } from "./plans.controller";
import { PlansService } from "./plans.service";
import { SupervisionsModule } from "../supervisions/supervisions.module";

@Module({
  imports: [forwardRef(() => SupervisionsModule)],
  controllers: [PlansController],
  providers: [PlansService],
  exports: [PlansService],
})
export class PlansModule {}
