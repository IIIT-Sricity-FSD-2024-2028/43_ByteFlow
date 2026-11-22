import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Patch,
  ForbiddenException,
  Request,
} from "@nestjs/common";
import {
  ApiTags,
  ApiBearerAuth,
  ApiHeader,
  ApiOperation,
  ApiResponse,
} from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { UserRole } from "../common/enums/role.enum";
import { AttendanceService } from "./attendance.service";
import { MarkAttendanceDto } from "./dto/mark-attendance.dto";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";

@ApiTags("Attendance")
@Controller("attendance")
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
export class AttendanceController {
  constructor(
    private readonly service: AttendanceService,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  @Get("farm-location")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Get the farm attendance location (Feature 6)" })
  getFarmLocation(@Request() req: any) {
    return this.service.getFarmLocation(Number(req.user.id || req.user.sub));
  }

  @Patch("farm-location")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Configure farm attendance location and radius (Feature 6)" })
  setFarmLocation(
    @Request() req: any,
    @Body() body: { latitude: number; longitude: number; radiusMeters: number },
  ) {
    return this.service.setFarmLocation(Number(req.user.id || req.user.sub), body || {});
  }

  @Post("check-in")
  @Roles(UserRole.WORKER, UserRole.FARMER, UserRole.SUPERVISOR, UserRole.ADMIN)
  @ApiOperation({ summary: "Worker check-in" })
  @ApiResponse({ status: 201, description: "Attendance record created" })
  async checkIn(
    @Request() req: any,
    @Body() dto: MarkAttendanceDto,
  ) {
    const requesterId = Number(req.user.id || req.user.sub);
    const role = req.user.role as UserRole;
    const targetUserId = role === UserRole.WORKER ? requesterId : dto.userId;

    // If worker is checking in, they need to provide farmerId
    // If farmer/supervisor is checking in a worker, they provide both
    const finalDto: MarkAttendanceDto = {
      ...dto,
      userId: targetUserId,
    };

    // For workers, try to get farmerId from the worker's assignedFarmerId
    if (role === UserRole.WORKER) {
      const worker = await this.users.findOne({
        where: { id: Number(targetUserId) },
      });
      // Attendance belongs to a farm, so a worker with no farmer can't check in.
      if (!worker || !worker.assignedFarmerId) {
        throw new ForbiddenException(
          "You are not working under any farmer yet. Join a farmer before checking in.",
        );
      }
      finalDto.farmerId = worker.assignedFarmerId;
    }

    return this.service.checkIn(finalDto, targetUserId);
  }

  @Patch("check-out")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker check-out" })
  @ApiResponse({
    status: 200,
    description: "Attendance record updated with check-out time",
  })
  checkOut(@Request() req: any) {
    return this.service.checkOut(Number(req.user.id || req.user.sub));
  }

  @Patch("approve")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Approve attendance" })
  @ApiResponse({ status: 200, description: "Attendance approved" })
  approve(
    @Request() req: any,
    @Body("attendanceId") attendanceId: number,
    @Body("workerId") workerId: number,
  ) {
    const farmerId = Number(req.user.id || req.user.sub);

    // If attendanceId is provided, use it directly
    if (attendanceId) {
      return this.service.approve(attendanceId, farmerId);
    }

    // Legacy: if only workerId is provided, find today's pending record
    if (workerId) {
      return this.service
        .getByDate(new Date().toISOString().split("T")[0])
        .then((records) => {
          const record = records.find(
            (r) =>
              Number(r.userId) === Number(workerId) &&
              (r.status === "pending_checkin" || r.status === "pending_checkout"),
          );
          if (!record) {
            throw new ForbiddenException(
              "No pending attendance found for this worker today.",
            );
          }
          return this.service.approve(record.id, farmerId);
        });
    }

    throw new ForbiddenException(
      "Either attendanceId or workerId must be provided.",
    );
  }

  @Patch("reject")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Reject attendance" })
  @ApiResponse({ status: 200, description: "Attendance rejected" })
  reject(
    @Request() req: any,
    @Body("attendanceId") attendanceId: number,
    @Body("workerId") workerId: number,
  ) {
    const farmerId = Number(req.user.id || req.user.sub);

    if (attendanceId) {
      return this.service.reject(attendanceId, farmerId);
    }

    if (workerId) {
      return this.service
        .getByDate(new Date().toISOString().split("T")[0])
        .then((records) => {
          const record = records.find(
            (r) =>
              Number(r.userId) === Number(workerId) &&
              (r.status === "pending_checkin" || r.status === "pending_checkout"),
          );
          if (!record) {
            throw new ForbiddenException(
              "No pending attendance found for this worker today.",
            );
          }
          return this.service.reject(record.id, farmerId);
        });
    }

    throw new ForbiddenException(
      "Either attendanceId or workerId must be provided.",
    );
  }

  @Get("by-date/:date")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get attendance by date" })
  @ApiResponse({
    status: 200,
    description: "Returns attendance records for the date",
  })
  getByDate(@Param("date") date: string, @Request() req: any) {
    if (req.user.role === UserRole.FARMER) {
      return this.service.getByDateForFarmer(
        date,
        Number(req.user.id || req.user.sub),
      );
    }
    return this.service.getByDate(date);
  }

  @Get("user/:userId")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER, UserRole.WORKER)
  @ApiOperation({ summary: "Get attendance by user" })
  @ApiResponse({
    status: 200,
    description: "Returns attendance records for the user",
  })
  async getByUser(
    @Request() req: any,
    @Param("userId") userId: string,
  ) {
    const targetUserId = +userId;
    const requesterId = Number(req.user.id || req.user.sub);
    const requesterRole = req.user.role as UserRole;

    // Workers can only view their own attendance
    if (requesterRole === UserRole.WORKER && targetUserId !== requesterId) {
      throw new ForbiddenException(
        "Workers can only view their own attendance",
      );
    }
    if (requesterRole === UserRole.FARMER) {
      const worker = await this.users.findOne({
        where: [
          { id: targetUserId, role: UserRole.WORKER, assignedFarmerId: requesterId },
          { id: targetUserId, role: UserRole.WORKER, createdBy: requesterId },
        ],
        select: { id: true },
      });
      if (!worker) {
        throw new ForbiddenException(
          "You can only view attendance for your own workers.",
        );
      }
    }

    return this.service.getByUser(targetUserId);
  }

  @Get("farmer/:farmerId")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get attendance by farmer" })
  @ApiResponse({
    status: 200,
    description: "Returns attendance records for the farmer",
  })
  getByFarmer(@Param("farmerId") farmerId: string, @Request() req: any) {
    if (
      req.user.role === UserRole.FARMER &&
      Number(farmerId) !== Number(req.user.id || req.user.sub)
    ) {
      throw new ForbiddenException(
        "You can only view attendance for your own farm.",
      );
    }
    return this.service.getByFarmer(+farmerId);
  }

  @Put(":id")
  @Roles(UserRole.ADMIN, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Update attendance record" })
  @ApiResponse({ status: 200, description: "Attendance record updated" })
  update(
    @Param("id") id: string,
    @Body() dto: MarkAttendanceDto,
  ) {
    return this.service.update(+id, dto);
  }
}
