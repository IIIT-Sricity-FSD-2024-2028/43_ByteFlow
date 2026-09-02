import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Headers,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiHeader,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { WorkerFarmerRequestsService } from "./worker-farmer-requests.service";
import {
  CreateWorkerFarmerRequestDto,
  CreateFarmerInvitationDto,
} from "./dto/create-request.dto";
import { RespondRequestDto } from "./dto/respond-request.dto";

@ApiTags("Worker-Farmer Requests")
@Controller("worker-farmer-requests")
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
  required: true,
})
export class WorkerFarmerRequestsController {
  constructor(private readonly service: WorkerFarmerRequestsService) {}

  @Post("worker/request-farmer")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker sends a request to join a farmer" })
  async workerRequestsFarmer(
    @Headers("x-user-id") userIdStr: string,
    @Body() dto: CreateWorkerFarmerRequestDto,
  ) {
    const workerId = parseInt(userIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.workerRequestsToFarmer(workerId, dto);
  }

  @Post("farmer/invite-worker")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer invites a worker by email or phone" })
  async farmerInvitesWorker(
    @Headers("x-user-id") userIdStr: string,
    @Body() dto: CreateFarmerInvitationDto,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.farmerInvitesWorker(farmerId, dto);
  }

  @Get("worker/my-requests")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker gets their own requests to farmers" })
  async getWorkerRequests(@Headers("x-user-id") userIdStr: string) {
    const workerId = parseInt(userIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.getWorkerRequests(workerId);
  }

  @Get("worker/my-invitations")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker gets pending invitations from farmers" })
  async getWorkerInvitations(@Headers("x-user-id") userIdStr: string) {
    const workerId = parseInt(userIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.getWorkerInvitations(workerId);
  }

  @Patch("worker/invitations/:id/respond")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker accepts or rejects a farmer invitation" })
  async workerRespondsToInvitation(
    @Headers("x-user-id") userIdStr: string,
    @Param("id") requestIdStr: string,
    @Body() dto: RespondRequestDto,
  ) {
    const workerId = parseInt(userIdStr, 10);
    const requestId = parseInt(requestIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.workerRespondToInvitation(requestId, workerId, dto);
  }

  @Get("farmer/my-requests")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer gets incoming worker requests" })
  async getFarmerRequests(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.getFarmerRequests(farmerId);
  }

  @Get("farmer/pending-requests")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer gets pending worker requests" })
  async getFarmerPendingRequests(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.getFarmerPendingRequests(farmerId);
  }

  @Patch("farmer/requests/:id/respond")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer accepts or rejects a worker request" })
  async farmerRespondsToRequest(
    @Headers("x-user-id") userIdStr: string,
    @Param("id") requestIdStr: string,
    @Body() dto: RespondRequestDto,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    const requestId = parseInt(requestIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.farmerRespondToRequest(requestId, farmerId, dto);
  }

  @Delete(":id")
  @Roles(UserRole.WORKER, UserRole.FARMER)
  @ApiOperation({ summary: "Cancel a pending request" })
  async cancelRequest(
    @Headers("x-user-id") userIdStr: string,
    @Headers("x-role") role: string,
    @Param("id") requestIdStr: string,
  ) {
    const userId = parseInt(userIdStr, 10);
    const requestId = parseInt(requestIdStr, 10);
    if (!userId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.service.cancelRequest(requestId, userId, role);
  }
}
