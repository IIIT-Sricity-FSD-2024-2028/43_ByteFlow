import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Request,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RatingsService } from "./ratings.service";
import { SubmitEvaluationDto } from "./dto/submit-evaluation.dto";

function identity(req: any): { id: number; role: string } {
  const id = Number(req?.user?.id ?? req?.user?.sub);
  const role = String(req?.user?.role || "");
  if (!Number.isFinite(id) || id <= 0) {
    throw new UnauthorizedException("User not authenticated");
  }
  return { id, role };
}

@ApiTags("Ratings")
@ApiBearerAuth("x-role")
@Controller("ratings")
@UseGuards(JwtAuthGuard, RolesGuard)
export class RatingsController {
  constructor(private readonly ratings: RatingsService) {}

  @Get("me")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "The signed-in user's rating profile" })
  me(@Request() req: any) {
    const { id, role } = identity(req);
    return this.ratings.getMyRating(id, role);
  }

  @Get("config")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "Current rating configuration (thresholds, parameters)" })
  config() {
    return this.ratings.getConfig();
  }

  @Get("history")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "The signed-in user's evaluation and rating history" })
  history(@Request() req: any) {
    const { id } = identity(req);
    return this.ratings.getHistory(id);
  }

  @Get("penalties")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "The signed-in user's recorded penalties" })
  penalties(@Request() req: any) {
    const { id } = identity(req);
    return this.ratings.getPenalties(id);
  }

  @Get("scores")
  @Roles(
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR,
    UserRole.FARMER,
    UserRole.WORKER,
  )
  @ApiOperation({ summary: "Batch rating lookup for user-selection screens" })
  scores(@Query("ids") ids: string) {
    return this.ratings.getScores(ids);
  }

  @Post("evaluations")
  @Roles(UserRole.FARMER, UserRole.SUPERVISOR, UserRole.WORKER)
  @ApiOperation({ summary: "Submit a reciprocal evaluation" })
  submit(@Request() req: any, @Body() dto: SubmitEvaluationDto) {
    const { id, role } = identity(req);
    return this.ratings.submit(id, role, dto);
  }
}
