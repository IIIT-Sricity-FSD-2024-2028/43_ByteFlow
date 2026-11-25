import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { ReferenceService } from "./reference.service";

/**
 * Verification reference data. Any signed-in user may read it; the catalogue
 * is not sensitive. It is served from local tables so the form never depends
 * on a third-party API at runtime.
 */
@ApiTags("Reference Data")
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller("reference")
export class ReferenceController {
  constructor(private readonly reference: ReferenceService) {}

  @Get("degrees")
  @ApiOperation({ summary: "List active degree programmes (optionally by level)" })
  listDegrees(
    @Query("level") level?: string,
    @Query("q") q?: string,
  ) {
    return this.reference.listDegrees({ level, q });
  }

  @Get("institutions")
  @ApiOperation({ summary: "Search institutions by name and/or state" })
  listInstitutions(
    @Query("q") q?: string,
    @Query("state") state?: string,
    @Query("limit") limit?: string,
  ) {
    return this.reference.listInstitutions({
      q,
      state,
      limit: limit ? parseInt(limit, 10) : undefined,
    });
  }

  @Get("states")
  @ApiOperation({ summary: "Indian states and union territories" })
  listStates() {
    return this.reference.states();
  }

  @Get("meta")
  @ApiOperation({ summary: "Reference dataset metadata" })
  meta() {
    return this.reference.datasetInfo();
  }
}
