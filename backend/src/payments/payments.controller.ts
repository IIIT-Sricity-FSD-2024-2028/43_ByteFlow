import {
  Controller,
  Get,
  Post,
  Param,
  Headers,
  UseGuards,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { ApiTags, ApiHeader, ApiOperation, ApiResponse } from "@nestjs/swagger";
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
  @Roles(UserRole.FARMER, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get current payment status for farmer" })
  async getStatus(
    @Headers("x-role") role: string,
    @Headers("x-user-id") userIdStr: string,
  ) {
    if (
      role !== UserRole.FARMER &&
      role !== UserRole.ADMIN &&
      role !== UserRole.SUPERUSER
    ) {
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
  @ApiOperation({ summary: "Initiate payment for farmer's accepted plan" })
  async initiate(@Headers("x-user-id") userIdStr: string) {
    const farmerId = parseInt(userIdStr, 10);
    if (!farmerId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.initiate(farmerId);
  }

  @Post(":id/confirm")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Confirm payment" })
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

  @Get("supervisor/farmers")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({
    summary:
      "Get connected farmers with subscription and payment details for supervisor",
  })
  async getSupervisorConnectedFarmers(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getSupervisorConnectedFarmers(supervisorId);
  }

  @Get("supervisor")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get payments received by logged-in supervisor" })
  async getMySupervisorPayments(@Headers("x-user-id") userIdStr: string) {
    const supervisorId = parseInt(userIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("User ID is required in header x-user-id");
    }
    return this.paymentsService.getPaymentsForSupervisor(supervisorId);
  }

  @Get("supervisor/:supervisorId")
  @Roles(UserRole.SUPERVISOR, UserRole.ADMIN, UserRole.SUPERUSER)
  @ApiOperation({ summary: "Get payments received by a specific supervisor" })
  async getSupervisorPayments(@Param("supervisorId") supervisorIdStr: string) {
    const supervisorId = parseInt(supervisorIdStr, 10);
    if (!supervisorId) {
      throw new BadRequestException("Invalid supervisor ID");
    }
    return this.paymentsService.getPaymentsForSupervisor(supervisorId);
  }

  @Get("transactions")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.MASTER,
    UserRole.TECHNICAL_ADMIN,
    UserRole.OPERATIONS_ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    UserRole.ADMIN1,
    UserRole.ADMIN2,
    UserRole.ADMIN3,
  )
  @ApiOperation({
    summary:
      "Get all payment transactions with 10% organization / 90% supervisor distribution for Super Admin",
  })
  async getAllTransactions() {
    return this.paymentsService.getAllTransactions();
  }

  @Get("transactions/:id")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.MASTER,
    UserRole.TECHNICAL_ADMIN,
    UserRole.OPERATIONS_ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
    UserRole.ADMIN1,
    UserRole.ADMIN2,
    UserRole.ADMIN3,
  )
  @ApiOperation({
    summary: "Get transaction details by ID or TxnId for Super Admin",
  })
  async getTransactionDetails(@Param("id") id: string) {
    return this.paymentsService.getTransactionById(id);
  }
}
