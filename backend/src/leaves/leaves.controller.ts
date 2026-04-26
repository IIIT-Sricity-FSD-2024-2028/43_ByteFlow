import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Headers,
  UseGuards,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiHeader } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { LeavesService } from "./leaves.service";
import { ApplyLeaveDto } from "./dto/apply-leave.dto";

@ApiTags("Leaves")
@Controller("leaves")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: 'x-role', description: 'User role: Superuser, Supervisor, Farmer, or Worker', required: true })
export class LeavesController {
  constructor(private readonly service: LeavesService) {}

  @Get(":userId")
  getByUser(@Param("userId") userId: string) {
    return this.service.getByUser(+userId);
  }

  @Get("pending/all")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  getPending() {
    return this.service.getPending();
  }

  @Post()
  @Roles(UserRole.WORKER)
  apply(@Body() dto: ApplyLeaveDto, @Headers('x-user-id') userId: string) {
    if (userId) {
      dto.userId = parseInt(userId, 10);
    }
    return this.service.apply(dto);
  }

  @Patch(":id/approve")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  approve(@Param("id") id: string, @Headers('x-user-id') userId: string) {
    const approverId = userId ? parseInt(userId, 10) : 1;
    return this.service.approve(+id, approverId);
  }

  @Patch(":id/reject")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  reject(@Param("id") id: string, @Headers('x-user-id') userId: string) {
    const approverId = userId ? parseInt(userId, 10) : 1;
    return this.service.reject(+id, approverId);
  }
}
