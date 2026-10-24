import { Module, forwardRef } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { SuggestionsController } from "./suggestions.controller";
import { SuggestionsService } from "./suggestions.service";
import { SuggestionsRepository } from "./suggestions.repository";
import { Suggestion } from "./entities/suggestion.entity";
import { CommonModule } from "../common/common.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [TypeOrmModule.forFeature([Suggestion]), forwardRef(() => CommonModule), forwardRef(() => UsersModule)],
  controllers: [SuggestionsController],
  providers: [SuggestionsService, SuggestionsRepository],
  exports: [SuggestionsService, SuggestionsRepository],
})
export class SuggestionsModule {}
