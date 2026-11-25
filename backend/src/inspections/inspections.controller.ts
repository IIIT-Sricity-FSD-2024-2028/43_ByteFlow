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
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { InspectionsService } from "./inspections.service";
import { InspectionRequestService } from "./inspection-request.service";
import { VisitQuotaService } from "./visit-quota.service";
import { CreateInspectionDto, UpdateInspectionDto } from "./dto/inspection.dto";
import {
  CreateInspectionRequestDto,
  UpdateInspectionRequestDto,
} from "./dto/inspection-request.dto";

@ApiTags("Inspections")
@Controller("inspections")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
export class InspectionsController {
  constructor(
    private readonly service: InspectionsService,
    private readonly requestService: InspectionRequestService,
    private readonly quotaService: VisitQuotaService,
  ) {}

  @Get("requests/quota")
  @Roles(UserRole.FARMER)
  @ApiOperation({
    summary: "Monthly farm-visit allowance left under the farmer's plan",
  })
  @ApiResponse({
    status: 200,
    description: "Plan limit, visits used this month and when it resets",
  })
  getVisitQuota(@Headers("x-user-id") userId: string) {
    return this.quotaService.getQuota(parseInt(userId, 10));
  }

  @Get("requests/all")
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all inspection requests" })
  @ApiResponse({ status: 200, description: "Return all inspection requests" })
  getAllRequests(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    const id = userId ? parseInt(userId, 10) : undefined;
    if (role === UserRole.FARMER) {
      return this.requestService.getByFarmer(id);
    }
    return this.requestService.getBySupervisor(id);
  }

  @Get("requests/pending")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Get pending inspection requests for supervisor" })
  @ApiResponse({ status: 200, description: "Return pending requests" })
  getPendingRequests(@Headers("x-user-id") userId: string) {
    return this.requestService.getPendingBySupervisor(parseInt(userId, 10));
  }

  @Post("requests")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Create inspection request" })
  @ApiResponse({ status: 201, description: "Request created successfully" })
  createRequest(
    @Headers("x-user-id") userId: string,
    @Body() dto: CreateInspectionRequestDto,
  ) {
    return this.requestService.create(dto, parseInt(userId, 10));
  }

  @Put("requests/:id/respond")
  @Roles(UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Respond to inspection request" })
  @ApiResponse({ status: 200, description: "Request responded successfully" })
  respondRequest(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Body() dto: UpdateInspectionRequestDto,
  ) {
    return this.requestService.respond(+id, dto, parseInt(userId, 10));
  }

  @Get("requests/:id")
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get inspection request by ID" })
  @ApiResponse({ status: 200, description: "Return the request" })
  @ApiResponse({ status: 404, description: "Request not found" })
  getRequest(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.requestService.getById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
  }

  @Delete("requests/:id")
  @Roles(UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Delete inspection request" })
  @ApiResponse({ status: 200, description: "Request deleted successfully" })
  deleteRequest(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.requestService.delete(
      +id,
      parseInt(userId, 10),
      role as any,
    );
  }

  @Get()
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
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
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get inspection by ID" })
  @ApiResponse({ status: 200, description: "Return the inspection" })
  @ApiResponse({ status: 404, description: "Inspection not found" })
  findOne(
    @Param("id") id: string,
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
  ) {
    return this.service.getById(
      +id,
      userId ? parseInt(userId, 10) : undefined,
      role as any,
    );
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
