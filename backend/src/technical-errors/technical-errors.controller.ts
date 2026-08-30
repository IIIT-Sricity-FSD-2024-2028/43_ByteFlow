import {
  Controller,
  Get,
  Patch,
  Post,
  Body,
  Param,
  UseGuards,
  ParseIntPipe,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { TechnicalErrorsService } from "./technical-errors.service";
import { AdminNoteDto } from "./dto/admin-note.dto";
import { UpdateErrorStatusDto } from "./dto/update-error-status.dto";

@ApiTags("Technical Errors")
@Controller("technical-errors")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: TechnicalAdmin",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: true,
})
export class TechnicalErrorsController {
  constructor(private readonly service: TechnicalErrorsService) {}

  @Get()
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get all technical errors" })
  @ApiResponse({ status: 200, description: "Returns list of technical errors" })
  findAll() {
    return this.service.getAll();
  }

  @Get("stats")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get error statistics" })
  @ApiResponse({
    status: 200,
    description: "Returns error stats: total, open, resolved, criticalHigh",
  })
  getStats() {
    return this.service.getStats();
  }

  @Get(":id")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Get technical error by ID" })
  @ApiResponse({ status: 200, description: "Returns error details" })
  @ApiResponse({ status: 404, description: "Error not found" })
  findOne(@Param("id", ParseIntPipe) id: number) {
    return this.service.getById(id);
  }

  @Patch(":id/status")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Update error status (OPEN/RESOLVED)" })
  @ApiResponse({ status: 200, description: "Error status updated" })
  @ApiResponse({ status: 404, description: "Error not found" })
  updateStatus(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateErrorStatusDto,
  ) {
    return this.service.updateStatus(id, dto.status, dto.resolutionNote);
  }

  @Post(":id/notes")
  @Roles(UserRole.TECHNICAL_ADMIN)
  @ApiOperation({ summary: "Add admin note to an error" })
  @ApiResponse({ status: 201, description: "Note added" })
  @ApiResponse({ status: 404, description: "Error not found" })
  addNote(@Param("id", ParseIntPipe) id: number, @Body() dto: AdminNoteDto) {
    return this.service.addAdminNote(id, dto.note, dto.addedBy);
  }
}
