import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  UseGuards,
  Headers,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { InspectionsService } from "./inspections.service";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";

@ApiTags("Inspections")
@Controller("inspections")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
export class InspectionsController {
  constructor(private readonly service: InspectionsService) {}

  @Get()
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all inspections" })
  @ApiResponse({ status: 200, description: "Return all inspections" })
  findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAll(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get inspection by ID" })
  @ApiResponse({ status: 200, description: "Return the inspection" })
  @ApiResponse({ status: 404, description: "Inspection not found" })
  findOne(@Param("id") id: string) {
    return this.service.getById(+id);
  }

  @Post()
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Create new inspection" })
  @ApiResponse({ status: 201, description: "Inspection created successfully" })
  create(
    @Headers("x-user-id") userId: string,
    @Body() dto: CreateInspectionDto,
  ) {
    const creatorId = userId ? parseInt(userId, 10) : undefined;
    return this.service.create(dto, creatorId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Update inspection" })
  @ApiResponse({ status: 200, description: "Inspection updated successfully" })
  update(
    @Param("id") id: string,
    @Body() dto: UpdateInspectionDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.update(
      +id,
      dto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Delete(":id")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Delete inspection" })
  @ApiResponse({ status: 200, description: "Inspection deleted successfully" })
  remove(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.delete(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
