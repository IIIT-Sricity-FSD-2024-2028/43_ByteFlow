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
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { WagesService } from "./wages.service";
import { CreateWageDto } from "./dto/create-wage.dto";

@ApiTags("Wages")
@Controller("wages")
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
export class WagesController {
  constructor(private readonly service: WagesService) {}

  @Get(":userId")
  @ApiOperation({ summary: "Get wages by user ID" })
  @ApiResponse({
    status: 200,
    description: "Returns wage records for the user",
  })
  getByUser(@Param("userId") userId: string) {
    return this.service.getByUser(+userId);
  }

  @Post("calculate")
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  @ApiOperation({ summary: "Calculate wages for a worker" })
  @ApiResponse({ status: 201, description: "Wage record calculated and saved" })
  calculate(@Headers("x-user-id") userId: string, @Body() dto: CreateWageDto) {
    return this.service.calculate(
      dto,
      userId ? parseInt(userId, 10) : undefined,
    );
  }

  @Patch(":id/paid")
  @Roles(UserRole.SUPERUSER, UserRole.FARMER)
  @ApiOperation({ summary: "Mark wage record as paid" })
  @ApiResponse({
    status: 200,
    description: "Wage record updated to paid status",
  })
  markAsPaid(@Headers("x-user-id") userId: string, @Param("id") id: string) {
    return this.service.markAsPaid(+id);
  }
}
