import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Put,
  Query,
  Request,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RatingsService } from "./ratings.service";
import { RatingConfigService } from "./rating-config.service";
import { UpdateRatingConfigDto } from "./dto/update-rating-config.dto";
import { ReviewPenaltyDto } from "./dto/review-penalty.dto";

@ApiTags("Admin Ratings")
@ApiBearerAuth("x-role")
@Controller("admin/ratings")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPERUSER)
export class RatingsAdminController {
  constructor(
    private readonly ratings: RatingsService,
    private readonly configService: RatingConfigService,
  ) {}

  @Get("config")
  @ApiOperation({ summary: "Read the rating configuration" })
  getConfig() {
    return this.configService.get();
  }

  @Put("config")
  @ApiOperation({ summary: "Update the rating configuration" })
  async updateConfig(@Body() dto: UpdateRatingConfigDto, @Request() req: any) {
    const adminId = Number(req?.user?.id ?? req?.user?.sub);
    return this.configService.update(dto as any, adminId);
  }

  @Get("penalties")
  @ApiOperation({ summary: "List penalty records" })
  penalties(@Query("userId") userId?: string) {
    return this.ratings.listAllPenalties(userId ? Number(userId) : undefined);
  }

  @Patch("penalties/:id")
  @ApiOperation({ summary: "Review or resolve a penalty" })
  reviewPenalty(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ReviewPenaltyDto,
    @Request() req: any,
  ) {
    const adminId = Number(req?.user?.id ?? req?.user?.sub);
    return this.ratings.reviewPenalty(id, dto, adminId);
  }

  @Get("users/:id/history")
  @ApiOperation({ summary: "Full rating history for a user" })
  userHistory(@Param("id", ParseIntPipe) id: number) {
    return this.ratings.getAdminUserHistory(id);
  }

  @Get("transactions")
  @ApiOperation({ summary: "Recent rating transactions (audit)" })
  transactions(@Query("limit") limit?: string) {
    return this.ratings.listRecentTransactions(limit ? Number(limit) : 200);
  }

  @Get("evaluations")
  @ApiOperation({ summary: "Recent evaluations (audit)" })
  evaluations(@Query("limit") limit?: string) {
    return this.ratings.listRecentEvaluations(limit ? Number(limit) : 200);
  }
}
