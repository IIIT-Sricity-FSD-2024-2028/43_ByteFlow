import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Headers,
  UseGuards,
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
import { CropSeason } from "../common/enums/crop-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { CropsService } from "./crops.service";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";

@ApiTags("Crops")
@Controller("crops")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: 'x-role', description: 'User role: Superuser, Supervisor, Farmer, or Worker', required: true })
@ApiHeader({ name: 'x-user-id', description: 'User ID making the request', required: false })
export class CropsController {
  constructor(private readonly cropsService: CropsService) {}

  @Get()
  @ApiOperation({ summary: "Get all crops" })
  @ApiResponse({ status: 200, description: "Crops retrieved successfully" })
  findAll() {
    return this.cropsService.getAllCrops();
  }

  @Get(":id")
  @ApiOperation({ summary: "Get crop by ID" })
  @ApiResponse({ status: 200, description: "Crop found" })
  @ApiResponse({ status: 404, description: "Crop not found" })
  findOne(@Param("id") id: string) {
    return this.cropsService.getCropById(+id);
  }

  @Get("field/:field")
  @ApiOperation({ summary: "Get crops by field" })
  @ApiParam({ name: "field", description: "Field name" })
  @ApiResponse({ status: 200, description: "Crops by field" })
  findByField(@Param("field") field: string) {
    return this.cropsService.getCropsByField(field);
  }

  @Get("season/:season")
  @ApiOperation({ summary: "Get crops by season" })
  @ApiParam({ enum: CropSeason, name: "season" })
  @ApiResponse({ status: 200, description: "Crops by season" })
  findBySeason(@Param("season") season: CropSeason) {
    return this.cropsService.getCropsBySeason(season);
  }

  @Post()
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Create new crop" })
  @ApiResponse({ status: 201, description: "Crop created successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  create(@Body() createCropDto: CreateCropDto, @Headers('x-user-id') userId: string) {
    return this.cropsService.createCrop(createCropDto, userId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update crop" })
  @ApiResponse({ status: 200, description: "Crop updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  update(@Param("id") id: string, @Body() updateCropDto: UpdateCropDto) {
    return this.cropsService.updateCrop(+id, updateCropDto);
  }

  @Delete(":id")
  @Roles(UserRole.SUPERUSER)
  @ApiOperation({ summary: "Delete crop" })
  @ApiResponse({ status: 200, description: "Crop deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  remove(@Param("id") id: string) {
    return this.cropsService.deleteCrop(+id);
  }
}
