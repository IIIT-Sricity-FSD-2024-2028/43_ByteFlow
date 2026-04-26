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
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiHeader } from "@nestjs/swagger";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { UserRole } from "../common/enums/role.enum";
import { AttendanceService } from "./attendance.service";
import { MarkAttendanceDto } from "./dto/mark-attendance.dto";

@ApiTags("Attendance")
@Controller("attendance")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: 'x-role', description: 'User role: Superuser, Supervisor, Farmer, or Worker', required: true })
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  @Post("check-in")
  @Roles(UserRole.WORKER)
  checkIn(@Headers('x-user-id') userId: string, @Body() dto: MarkAttendanceDto) {
    return this.service.checkIn(dto, userId ? parseInt(userId, 10) : undefined);
  }

  @Patch("check-out")
  @Roles(UserRole.WORKER)
  checkOut(@Headers('x-user-id') userId: string, @Body("id") id: number) {
    return this.service.checkOut(id);
  }

  @Get(":userId")
  getByUser(@Param("userId") userId: string) {
    return this.service.getByUser(+userId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
  update(@Headers('x-user-id') userId: string, @Param("id") id: string, @Body() dto: MarkAttendanceDto) {
    return this.service.update(+id, dto);
  }
}
