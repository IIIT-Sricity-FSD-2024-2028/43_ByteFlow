import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  Req,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { actorFromRequest } from "./support.access";
import { SupportAgentService } from "./support-agent.service";
import { supportMulterOptions } from "./support.multer";
import {
  AgentTicketQueryDto,
  AnalyticsQueryDto,
  AssignTicketDto,
  ChangePriorityDto,
  ChangeStatusDto,
  InternalNoteDto,
  ReplyDto,
  RequestInfoDto,
  ResolveTicketDto,
  TransferTicketDto,
} from "./dto/agent.dto";
import { ReopenTicketDto } from "./dto/ticket.dto";

@ApiTags("Support (Agent)")
@ApiBearerAuth()
@Controller("support/agent")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(
  UserRole.CUSTOMER_CARE_AGENT,
  UserRole.SUPERUSER,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
  UserRole.TECHNICAL_ADMIN,
  UserRole.OPERATIONS_ADMIN,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
)
export class SupportAgentController {
  constructor(private readonly agents: SupportAgentService) {}

  @Get("dashboard")
  @ApiOperation({ summary: "Agent dashboard metrics" })
  dashboard(@Req() req: any) {
    return this.agents.dashboard(actorFromRequest(req));
  }

  @Get("tickets")
  @ApiOperation({ summary: "Agent ticket queue (scope=mine|all|unassigned)" })
  listTickets(@Req() req: any, @Query() query: AgentTicketQueryDto) {
    return this.agents.listTickets(actorFromRequest(req), query);
  }

  @Get("tickets/unassigned")
  @ApiOperation({ summary: "Unassigned ticket queue" })
  listUnassigned(@Req() req: any, @Query() query: AgentTicketQueryDto) {
    return this.agents.listUnassigned(actorFromRequest(req), query);
  }

  @Get("analytics")
  @ApiOperation({ summary: "Agent analytics (own scope; admins see everything)" })
  analytics(@Req() req: any, @Query() query: AnalyticsQueryDto) {
    return this.agents.analytics(actorFromRequest(req), query);
  }

  @Get("agents")
  @ApiOperation({ summary: "Assignable customer care agents" })
  assignableAgents(@Req() req: any) {
    return this.agents.assignableAgents(actorFromRequest(req));
  }

  @Get("profile")
  @ApiOperation({ summary: "Own agent statistics" })
  profile(@Req() req: any) {
    return this.agents.profile(actorFromRequest(req));
  }

  @Get("tickets/:id")
  @ApiOperation({ summary: "Agent ticket workspace (internal notes included)" })
  ticket(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.agents.getTicket(actorFromRequest(req), id);
  }

  @Post("tickets/:id/assign")
  @ApiOperation({ summary: "Assign a ticket to the caller or another active agent" })
  assign(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AssignTicketDto,
  ) {
    return this.agents.assign(actorFromRequest(req), id, dto.agentId);
  }

  @Post("tickets/:id/transfer")
  @ApiOperation({ summary: "Transfer an assigned ticket to another active agent" })
  transfer(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: TransferTicketDto,
  ) {
    return this.agents.transfer(actorFromRequest(req), id, dto.agentId);
  }

  @Patch("tickets/:id/status")
  @ApiOperation({ summary: "Change the ticket status through the state machine" })
  changeStatus(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ChangeStatusDto,
  ) {
    return this.agents.changeStatus(actorFromRequest(req), id, dto);
  }

  @Patch("tickets/:id/priority")
  @ApiOperation({ summary: "Change the ticket priority" })
  changePriority(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ChangePriorityDto,
  ) {
    return this.agents.changePriority(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/reply")
  @ApiOperation({ summary: "Reply to the customer" })
  reply(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ReplyDto,
  ) {
    return this.agents.reply(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/internal-notes")
  @ApiOperation({ summary: "Add an internal note (never customer-visible)" })
  internalNote(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: InternalNoteDto,
  ) {
    return this.agents.internalNote(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/request-info")
  @ApiOperation({ summary: "Ask the customer for more information" })
  requestInfo(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: RequestInfoDto,
  ) {
    return this.agents.requestInfo(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/resolve")
  @ApiOperation({ summary: "Resolve a ticket with a customer-visible reply" })
  resolve(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ResolveTicketDto,
  ) {
    return this.agents.resolve(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/reopen")
  @ApiOperation({ summary: "Reopen a closed ticket (admin only in v1)" })
  reopen(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ReopenTicketDto,
  ) {
    return this.agents.reopen(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/attachments")
  @UseInterceptors(FileInterceptor("file", supportMulterOptions))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: {
        file: { type: "string", format: "binary" },
        visibility: { type: "string", enum: ["CUSTOMER", "INTERNAL"] },
      },
    },
  })
  @ApiOperation({ summary: "Upload a customer or internal attachment" })
  uploadAttachment(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
    @Body("visibility") visibility?: string,
  ) {
    return this.agents.uploadAttachment(
      actorFromRequest(req),
      id,
      file,
      visibility || "CUSTOMER",
    );
  }
}
