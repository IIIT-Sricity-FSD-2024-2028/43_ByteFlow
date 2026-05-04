import { Module, forwardRef } from "@nestjs/common";
import { SuggestionsController } from "./suggestions.controller";
import { SuggestionsService } from "./suggestions.service";
import { SuggestionsRepository } from "./suggestions.repository";
import { CommonModule } from "../common/common.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [forwardRef(() => CommonModule), forwardRef(() => UsersModule)],
  controllers: [SuggestionsController],
  providers: [SuggestionsService, SuggestionsRepository],
  exports: [SuggestionsService, SuggestionsRepository],
})
export class SuggestionsModule {}
