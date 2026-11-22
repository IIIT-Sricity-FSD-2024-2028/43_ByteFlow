import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Request,
  ForbiddenException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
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
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { LeavesService } from "./leaves.service";
import { ApplyLeaveDto } from "./dto/apply-leave.dto";
import { User } from "../users/entities/user.entity";

@ApiTags("Leaves")
@Controller("leaves")
@UseGuards(JwtAuthGuard, RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Admin, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: false,
})
export class LeavesController {
  constructor(
    private readonly service: LeavesService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  @Get(":userId")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get leave requests by user ID" })
  @ApiResponse({
    status: 200,
    description: "Returns leave requests for the user",
  })
  async getByUser(@Param("userId") userId: string, @Request() req: any) {
    const requesterId = Number(req.user.id || req.user.sub);
    const targetId = Number(userId);
    if (req.user.role === UserRole.WORKER && requesterId !== targetId) {
      throw new ForbiddenException("Workers can only view their own leave requests.");
    }
    if (req.user.role === UserRole.FARMER) {
      const worker = await this.users.findOne({
        where: [
          { id: targetId, role: UserRole.WORKER, assignedFarmerId: requesterId },
          { id: targetId, role: UserRole.WORKER, createdBy: requesterId },
        ],
        select: { id: true },
      });
      if (!worker) {
        throw new ForbiddenException("You can only view leave requests for your workers.");
      }
    }
    return this.service.getByUser(targetId);
  }

  @Get("pending/all")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get all pending leave requests" })
  @ApiResponse({ status: 200, description: "Returns list of pending leaves" })
  getPending(@Request() req: any) {
    const farmerId = req.user.role === UserRole.FARMER
      ? Number(req.user.id || req.user.sub)
      : undefined;
    return this.service.getPending(farmerId);
  }

  @Post()
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Apply for leave" })
  @ApiResponse({ status: 201, description: "Leave request submitted" })
  apply(@Body() dto: ApplyLeaveDto, @Request() req: any) {
    return this.service.apply({
      ...dto,
      userId: Number(req.user.id || req.user.sub),
    });
  }

  @Patch(":id/approve")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Approve a leave request" })
  @ApiResponse({ status: 200, description: "Leave request approved" })
  approve(@Param("id") id: string, @Request() req: any) {
    const approverId = Number(req.user.id || req.user.sub);
    const farmerId = req.user.role === UserRole.FARMER ? approverId : undefined;
    return this.service.approve(+id, approverId, farmerId);
  }

  @Patch(":id/reject")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Reject a leave request" })
  @ApiResponse({ status: 200, description: "Leave request rejected" })
  reject(@Param("id") id: string, @Request() req: any) {
    const approverId = Number(req.user.id || req.user.sub);
    const farmerId = req.user.role === UserRole.FARMER ? approverId : undefined;
    return this.service.reject(+id, approverId, farmerId);
  }
}
