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
import { ResourceType } from "../common/enums/resource-type.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { ResourcesService } from "./resources.service";
import { CreateResourceDto } from "./dto/create-resource.dto";
import { UpdateResourceDto } from "./dto/update-resource.dto";

@ApiTags("Resources")
@Controller("resources")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
export class ResourcesController {
  constructor(private readonly service: ResourcesService) {}

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all resources" })
  @ApiResponse({ status: 200, description: "Returns list of resources" })
  findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getAll(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("pesticides")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all pesticides" })
  @ApiResponse({
    status: 200,
    description: "Pesticides retrieved successfully",
  })
  findPesticides(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getPesticides(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("fertilizers")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all fertilizers" })
  @ApiResponse({
    status: 200,
    description: "Fertilizers retrieved successfully",
  })
  findFertilizers(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getFertilizers(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("low-stock/all")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get resources with low stock" })
  @ApiResponse({
    status: 200,
    description: "Returns list of low stock resources",
  })
  findLowStock(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getLowStock(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("type/:type")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get resources by type" })
  @ApiResponse({
    status: 200,
    description: "Returns filtered list of resources",
  })
  findByType(
    @Param("type") type: ResourceType,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getByType(
      type,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get resource by ID" })
  @ApiResponse({ status: 200, description: "Returns resource details" })
  @ApiResponse({ status: 404, description: "Resource not found" })
  findOne(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Create a new resource" })
  @ApiResponse({ status: 201, description: "Resource created successfully" })
  create(@Headers("x-user-id") userId: string, @Body() dto: CreateResourceDto) {
    return this.service.create(dto, userId ? parseInt(userId, 10) : undefined);
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update an existing resource" })
  @ApiResponse({ status: 200, description: "Resource updated successfully" })
  @ApiResponse({ status: 404, description: "Resource not found" })
  update(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Body() dto: UpdateResourceDto,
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
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete a resource" })
  @ApiResponse({ status: 200, description: "Resource deleted successfully" })
  @ApiResponse({ status: 404, description: "Resource not found" })
  remove(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.delete(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
