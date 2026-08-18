import { Module, forwardRef } from "@nestjs/common";
import { SupervisionsController } from "./supervisions.controller";
import { SupervisionsService } from "./supervisions.service";
import { PlansModule } from "../plans/plans.module";

@Module({
  imports: [forwardRef(() => PlansModule)],
  controllers: [SupervisionsController],
  providers: [SupervisionsService],
  exports: [SupervisionsService],
})
export class SupervisionsModule {}
