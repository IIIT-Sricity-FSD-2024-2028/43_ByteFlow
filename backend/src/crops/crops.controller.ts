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
import { CropSeason, CropStatus } from "../common/enums/crop-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { CropsService } from "./crops.service";
import { CreateCropDto } from "./dto/create-crop.dto";
import { UpdateCropDto } from "./dto/update-crop.dto";
import { UpdateCropTimelineDto } from "./dto/update-crop-timeline.dto";

@ApiTags("Crops")
@Controller("crops")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role for authorization (Admin/Supervisor/Farmer/Worker)",
  required: true,
})
export class CropsController {
  constructor(private readonly cropsService: CropsService) {}

  @Get()
  @ApiOperation({ summary: "Get all crops" })
  @ApiResponse({ status: 200, description: "Crops retrieved successfully" })
  findAll(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getAllCrops(
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id")
  @ApiOperation({ summary: "Get crop by ID" })
  @ApiResponse({ status: 200, description: "Crop found" })
  @ApiResponse({ status: 404, description: "Crop not found" })
  findOne(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getCropById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("field/:field")
  @ApiOperation({ summary: "Get crops by field" })
  @ApiParam({ name: "field", description: "Field name" })
  @ApiResponse({ status: 200, description: "Crops by field" })
  findByField(
    @Param("field") field: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getCropsByField(
      field,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("season/:season")
  @ApiOperation({ summary: "Get crops by season" })
  @ApiParam({ enum: CropSeason, name: "season" })
  @ApiResponse({ status: 200, description: "Crops by season" })
  findBySeason(
    @Param("season") season: CropSeason,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getCropsBySeason(
      season,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get("status/:status")
  @ApiOperation({ summary: "Get crops by status" })
  @ApiParam({ enum: CropStatus, name: "status" })
  @ApiResponse({ status: 200, description: "Crops by status" })
  findByStatus(
    @Param("status") status: CropStatus,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getCropsByStatus(
      status,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Create new crop" })
  @ApiResponse({ status: 201, description: "Crop created successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  create(
    @Body() createCropDto: CreateCropDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.createCrop(createCropDto, userId, role as any);
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Update crop" })
  @ApiResponse({ status: 200, description: "Crop updated successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  update(
    @Param("id") id: string,
    @Body() updateCropDto: UpdateCropDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.updateCrop(
      +id,
      updateCropDto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete crop" })
  @ApiResponse({ status: 200, description: "Crop deleted successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  remove(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.deleteCrop(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Get(":id/timeline")
  @ApiOperation({ summary: "Get crop timeline" })
  @ApiResponse({ status: 200, description: "Crop timeline retrieved" })
  @ApiResponse({ status: 404, description: "Crop not found" })
  getTimeline(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.getCropTimeline(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Put(":id/timeline")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Save crop timeline (draft)" })
  @ApiResponse({ status: 200, description: "Timeline saved successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  saveTimeline(
    @Param("id") id: string,
    @Body() updateCropTimelineDto: UpdateCropTimelineDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.saveCropTimeline(
      +id,
      updateCropTimelineDto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post(":id/timeline/confirm")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Confirm crop timeline for farmer" })
  @ApiResponse({ status: 200, description: "Timeline confirmed successfully" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  confirmTimeline(
    @Param("id") id: string,
    @Body() updateCropTimelineDto: UpdateCropTimelineDto,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.confirmCropTimeline(
      +id,
      updateCropTimelineDto,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Post(":id/timeline/request")
  @Roles(UserRole.ADMIN, UserRole.FARMER)
  @ApiOperation({
    summary: "Farmer requests an activity timeline for the crop",
  })
  @ApiResponse({ status: 200, description: "Timeline request sent" })
  @ApiResponse({ status: 403, description: "Insufficient permissions" })
  requestTimeline(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.cropsService.requestCropTimeline(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }
}
