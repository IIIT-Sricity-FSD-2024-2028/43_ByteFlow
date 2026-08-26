import {
  Controller,
  Get,
  Post,
  Put,
  Body,
  Param,
  UseGuards,
  Patch,
  Headers,
  ForbiddenException,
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
import { UserRole } from "../common/enums/role.enum";
import { AttendanceService } from "./attendance.service";
import { MarkAttendanceDto } from "./dto/mark-attendance.dto";

@ApiTags("Attendance")
@Controller("attendance")
@UseGuards(RolesGuard, FarmerOnboardingGuard)
@ApiBearerAuth("x-role")
@ApiHeader({
  name: "x-role",
  description: "User role: Superuser, Supervisor, Farmer, or Worker",
  required: true,
})
@ApiHeader({
  name: "x-user-id",
  description: "User ID of the requester",
  required: false,
})
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  @Post("check-in")
  @Roles(
    UserRole.WORKER,
    UserRole.FARMER,
    UserRole.SUPERVISOR,
    UserRole.SUPERUSER,
  )
  @ApiOperation({ summary: "Worker check-in" })
  @ApiResponse({ status: 201, description: "Attendance record created" })
  checkIn(
    @Headers("x-user-id") userId: string,
    @Headers("x-role") role: string,
    @Body() dto: MarkAttendanceDto,
  ) {
    const requesterId = userId ? parseInt(userId, 10) : undefined;
    const targetUserId = role === UserRole.WORKER ? requesterId : dto.userId;
    return this.service.checkIn(dto, targetUserId);
  }

  @Patch("check-out")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Worker check-out" })
  @ApiResponse({
    status: 200,
    description: "Attendance record updated with check-out time",
  })
  checkOut(@Headers("x-user-id") userId: string) {
    return this.service.checkOut(userId ? parseInt(userId, 10) : 0);
  }

  @Patch("approve")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Approve attendance" })
  @ApiResponse({ status: 200, description: "Attendance approved" })
  approve(@Body("userId") userId: number) {
    return this.service.approve(userId);
  }

  @Get("by-date/:date")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  @ApiOperation({ summary: "Get attendance by date" })
  @ApiResponse({
    status: 200,
    description: "Returns attendance records for the date",
  })
  getByDate(@Param("date") date: string) {
    return this.service.getByDate(date);
  }

  @Get("user/:userId")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "Get attendance by user" })
  @ApiResponse({
    status: 200,
    description: "Returns attendance records for the user",
  })
  getByUser(
    @Headers("x-user-id") requestingUserId: string,
    @Headers("x-role") requestingUserRole: string,
    @Param("userId") userId: string,
  ) {
    const targetUserId = +userId;
    const requesterId = requestingUserId ? parseInt(requestingUserId, 10) : 0;
    const requesterRole = requestingUserRole as UserRole;

    // Workers can only view their own attendance
    if (requesterRole === UserRole.WORKER && targetUserId !== requesterId) {
      throw new ForbiddenException(
        "Workers can only view their own attendance",
      );
    }

    return this.service.getByUser(targetUserId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
  @ApiOperation({ summary: "Update attendance record" })
  @ApiResponse({ status: 200, description: "Attendance record updated" })
  update(
    @Headers("x-user-id") userId: string,
    @Param("id") id: string,
    @Body() dto: MarkAttendanceDto,
  ) {
    return this.service.update(+id, dto);
  }
}
