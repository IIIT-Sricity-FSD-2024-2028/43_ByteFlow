import { Body, Controller, Get, Param, ParseIntPipe, Post, Put, Request, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { Roles } from "../common/decorators/roles.decorator";
import { UserRole } from "../common/enums/role.enum";
import { RolesGuard } from "../common/guards/roles.guard";
import { FarmerOnboardingGuard } from "../onboarding/farmer-onboarding.guard";
import { TaskTipDto } from "./dto/task-board.dto";
import { TaskBoardService } from "./task-board.service";

const userId = (req: any) => Number(req.user.id || req.user.sub);

@ApiTags("Task board")
@ApiBearerAuth("x-role")
@Controller("task-board")
@UseGuards(JwtAuthGuard, RolesGuard, FarmerOnboardingGuard)
export class TaskBoardController {
  constructor(private readonly board: TaskBoardService) {}

  @Post(":id/announce")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Announce a created, unassigned task to all of the farmer's workers; the first to claim it gets it" })
  announce(@Request() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.board.announce(userId(req), id);
  }

  @Get("farmer")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "The farmer's announced tasks, who took them, and tips" })
  farmerBoard(@Request() req: any) {
    return this.board.farmerBoard(userId(req));
  }

  @Put(":id/tip")
  @Roles(UserRole.FARMER)
  @ApiOperation({ summary: "Set the tip (₹0–5000) for one claimed task; it goes into the worker's next wage" })
  setTip(@Request() req: any, @Param("id", ParseIntPipe) id: number, @Body() dto: TaskTipDto) {
    return this.board.setTip(userId(req), id, dto.amount);
  }

  @Get("open")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Open tasks of the worker's farmer, and the ones this worker took" })
  workerBoard(@Request() req: any) {
    return this.board.workerBoard(userId(req));
  }

  @Post(":id/claim")
  @Roles(UserRole.WORKER)
  @ApiOperation({ summary: "Take an announced task; only the first worker gets it" })
  claim(@Request() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.board.claim(userId(req), id);
  }
}
