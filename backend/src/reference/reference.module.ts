import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { ReferenceDegree } from "./entities/reference-degree.entity";
import { ReferenceInstitution } from "./entities/reference-institution.entity";
import { ReferenceService } from "./reference.service";
import { ReferenceController } from "./reference.controller";

@Module({
  imports: [
    TypeOrmModule.forFeature([ReferenceDegree, ReferenceInstitution]),
  ],
  controllers: [ReferenceController],
  providers: [ReferenceService],
  exports: [ReferenceService],
})
export class ReferenceModule {}
