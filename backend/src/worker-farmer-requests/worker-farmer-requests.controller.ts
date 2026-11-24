import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  BadRequestException,
  Request,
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
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { WorkerFarmerRequestsService } from "./worker-farmer-requests.service";
import {
  CreateWorkerFarmerRequestDto,
  CreateFarmerInvitationDto,
} from "./dto/create-request.dto";
import { RespondRequestDto } from "./dto/respond-request.dto";

@ApiTags("Worker-Farmer Requests")
@Controller("worker-farmer-requests")
@UseGuards(JwtAuthGuard, RolesGuard)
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
    @Request() req: any,
    @Body() dto: CreateWorkerFarmerRequestDto,
  ) {
    const workerId = Number(req.user.id || req.user.sub);
    if (!workerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.workerRequestsToFarmer(workerId, dto);
  }

  @Post("farmer/invite-worker")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer invites a worker by email or phone" })
  async farmerInvitesWorker(
    @Request() req: any,
    @Body() dto: CreateFarmerInvitationDto,
  ) {
    const farmerId = Number(req.user.id || req.user.sub);
    if (!farmerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.farmerInvitesWorker(farmerId, dto);
  }

  @Get("worker/my-requests")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker gets their own requests to farmers" })
  async getWorkerRequests(@Request() req: any) {
    const workerId = Number(req.user.id || req.user.sub);
    if (!workerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.getWorkerRequests(workerId);
  }

  @Get("worker/my-invitations")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker gets pending invitations from farmers" })
  async getWorkerInvitations(@Request() req: any) {
    const workerId = Number(req.user.id || req.user.sub);
    if (!workerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.getWorkerInvitations(workerId);
  }

  @Patch("worker/invitations/:id/respond")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker accepts or rejects a farmer invitation" })
  async workerRespondsToInvitation(
    @Request() req: any,
    @Param("id") requestIdStr: string,
    @Body() dto: RespondRequestDto,
  ) {
    const workerId = Number(req.user.id || req.user.sub);
    const requestId = parseInt(requestIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.workerRespondToInvitation(requestId, workerId, dto);
  }

  @Get("farmer/my-requests")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer gets incoming worker requests" })
  async getFarmerRequests(@Request() req: any) {
    const farmerId = Number(req.user.id || req.user.sub);
    if (!farmerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.getFarmerRequests(farmerId);
  }

  @Get("farmer/pending-requests")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer gets pending worker requests" })
  async getFarmerPendingRequests(@Request() req: any) {
    const farmerId = Number(req.user.id || req.user.sub);
    if (!farmerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.getFarmerPendingRequests(farmerId);
  }

  @Patch("farmer/requests/:id/respond")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Farmer accepts or rejects a worker request" })
  async farmerRespondsToRequest(
    @Request() req: any,
    @Param("id") requestIdStr: string,
    @Body() dto: RespondRequestDto,
  ) {
    const farmerId = Number(req.user.id || req.user.sub);
    const requestId = parseInt(requestIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.farmerRespondToRequest(requestId, farmerId, dto);
  }

  @Delete("worker/farmers/:farmerId")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker leaves a farmer they are working for" })
  async leaveFarmer(
    @Request() req: any,
    @Param("farmerId") farmerIdStr: string,
  ) {
    const workerId = Number(req.user.id || req.user.sub);
    const farmerId = parseInt(farmerIdStr, 10);
    if (!workerId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.leaveFarmer(workerId, farmerId);
  }

  @Delete(":id")
  @Roles(UserRole.WORKER, UserRole.FARMER)
  @ApiOperation({ summary: "Cancel a pending request" })
  async cancelRequest(
    @Request() req: any,
    @Param("id") requestIdStr: string,
  ) {
    const userId = Number(req.user.id || req.user.sub);
    const requestId = parseInt(requestIdStr, 10);
    if (!userId) {
      throw new BadRequestException("Authenticated user identity is missing.");
    }
    return this.service.cancelRequest(requestId, userId, req.user.role);
  }
}
