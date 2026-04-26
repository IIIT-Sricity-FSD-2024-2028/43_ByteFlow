import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Headers,
} from "@nestjs/common";
import { ApiTags, ApiBearerAuth, ApiHeader } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { WagesService } from "./wages.service";
import { CreateWageDto } from "./wages.repository";

@ApiTags("Wages")
@Controller("wages")
@UseGuards(RolesGuard)
@ApiBearerAuth("x-role")
@ApiHeader({ name: 'x-role', description: 'User role: Superuser, Supervisor, Farmer, or Worker', required: true })
export class WagesController {
  constructor(private readonly service: WagesService) {}

  @Get(":userId")
  getByUser(@Param("userId") userId: string) {
    return this.service.getByUser(+userId);
  }

  @Post("calculate")
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  calculate(@Headers('x-user-id') userId: string, @Body() dto: CreateWageDto) {
    return this.service.calculate(dto, userId ? parseInt(userId, 10) : undefined);
  }

  @Patch(":id/paid")
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  markAsPaid(@Headers('x-user-id') userId: string, @Param("id") id: string) {
    return this.service.markAsPaid(+id);
  }
}
