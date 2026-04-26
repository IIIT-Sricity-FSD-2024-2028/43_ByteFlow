import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
  Headers,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiHeader } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { IssueStatus, IssueCategory } from "../common/enums/issue-status.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { IssuesService } from "./issues.service";
import { CreateIssueDto } from "./dto/create-issue.dto";

@ApiTags("Issues")
@Controller("issues")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: 'x-role', description: 'User role: Superuser, Supervisor, Farmer, or Worker', required: true })
export class IssuesController {
  constructor(private readonly service: IssuesService) {}

  @Get() findAll() {
    return this.service.getAll();
  }
  @Get(":id") findOne(@Param("id") id: string) {
    return this.service.getById(+id);
  }
  @Get("status/:status") findByStatus(@Param("status") status: IssueStatus) {
    return this.service.getByStatus(status);
  }
  @Get("category/:category") findByCategory(
    @Param("category") category: IssueCategory,
  ) {
    return this.service.getByCategory(category);
  }

  @Post()
  @Roles(
    UserRole.SUPERUSER,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  create(@Body() dto: CreateIssueDto, @Headers('x-user-id') userId: string) {
    const reporterId = userId ? parseInt(userId, 10) : null;
    return this.service.create(dto, reporterId);
  }

  @Put(":id")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR, UserRole.FARMER)
  update(@Param("id") id: string, @Body() dto: any) {
    return this.service.update(+id, dto);
  }

  @Patch(":id/status")
  @Roles(UserRole.SUPERUSER, UserRole.SUPERVISOR)
  updateStatus(@Param("id") id: string, @Body("status") status: IssueStatus, @Headers('x-user-id') userId: string) {
    return this.service.updateStatus(+id, status, userId || "Admin");
  }

  @Delete(":id")
  @Roles(UserRole.SUPERUSER)
  remove(@Param("id") id: string) {
    return this.service.delete(+id);
  }
}
