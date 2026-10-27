import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Headers,
  Query,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiParam,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { UseGuards } from "@nestjs/common";
import { SuggestionsService } from "./suggestions.service";
import {
  CreateSuggestionDto,
  UpdateSuggestionDto,
} from "./dto/create-suggestion.dto";

@ApiTags("Suggestions")
@Controller("suggestions")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID making the request",
  required: false,
})
export class SuggestionsController {
  constructor(private readonly service: SuggestionsService) {}

  @Get()
  @ApiOperation({ summary: "Get all suggestions" })
  @ApiResponse({
    status: 200,
    description: "Suggestions retrieved successfully",
  })
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER, UserRole.ADMIN)
  findAll() {
    return this.service.getAll();
  }

  @Get(":id")
  @ApiOperation({ summary: "Get suggestion by ID" })
  @ApiParam({ name: "id", description: "Suggestion ID" })
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER, UserRole.ADMIN)
  findOne(@Param("id") id: string) {
    return this.service.getById(+id);
  }

  @Get("farmer/:farmerId")
  @ApiOperation({ summary: "Get suggestions for a specific farmer" })
  @ApiParam({ name: "farmerId", description: "Farmer ID" })
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER, UserRole.ADMIN)
  findByFarmer(@Param("farmerId") farmerId: string) {
    return this.service.getByFarmer(+farmerId);
  }

  @Get("supervisor/:supervisorId")
  @ApiOperation({ summary: "Get suggestions by supervisor" })
  @ApiParam({ name: "supervisorId", description: "Supervisor ID" })
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN)
  findBySupervisor(@Param("supervisorId") supervisorId: string) {
    return this.service.getBySupervisor(+supervisorId);
  }

  @Post()
  @ApiOperation({ summary: "Create a new suggestion (Supervisor only)" })
  @ApiResponse({ status: 201, description: "Suggestion created successfully" })
  @Roles(UserRole.SUPERVISOR)
  create(
    @Headers("x-user-id") userId: string,
    @Body() dto: CreateSuggestionDto,
  ) {
    return this.service.create(dto, parseInt(userId, 10));
  }

  @Put(":id")
  @ApiOperation({ summary: "Update a suggestion" })
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER)
  update(
    @Param("id") id: string,
    @Body() dto: UpdateSuggestionDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.update(+id, dto, parseInt(userId, 10), role);
  }

  @Delete(":id")
  @ApiOperation({ summary: "Delete a suggestion (Supervisor only)" })
  @Roles(UserRole.SUPERVISOR)
  delete(@Param("id") id: string, @Headers("x-user-id") userId: string) {
    return this.service.delete(+id, parseInt(userId, 10));
  }
}
