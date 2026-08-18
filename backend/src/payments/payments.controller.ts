import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Headers,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { ApiTags, ApiHeader } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { PaymentsService } from "./payments.service";

@ApiTags("Payments")
@ApiHeader({ name: "x-role", description: "User role", required: true })
@ApiHeader({ name: "x-user-id", description: "User ID", required: true })
@Controller("payments")
@UseGuards(RolesGuard)
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get("status")
  @Roles(UserRole.FARMER, UserRole.SUPERUSER)
  @ApiHeader({ name: "x-user-id", description: "Farmer ID", required: true })
  async getStatus(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    if (role !== UserRole.FARMER && role !== UserRole.SUPERUSER) {
      throw new ForbiddenException("Only farmers can view payment status.");
    }
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getStatusForFarmer(farmerId);
  }

  @Post("initiate")
  @Roles(UserRole.FARMER)
  async initiate(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.initiate(farmerId);
  }

  @Post(":id/confirm")
  @Roles(UserRole.FARMER)
  async confirm(
    @Param("id") idStr: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.confirm(parseInt(idStr, 10), farmerId);
  }
}
