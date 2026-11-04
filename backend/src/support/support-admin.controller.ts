import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import { UserRole } from "../common/enums/role.enum";
import { Roles } from "../common/decorators/roles.decorator";
import { RolesGuard } from "../common/guards/roles.guard";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { actorFromRequest } from "./support.access";
import { SupportAdminService } from "./support-admin.service";
import { SupportConfigService } from "./support-config.service";
import { SupportKbService } from "./support-kb.service";
import {
  AdminAssignTicketDto,
  AdminTicketQueryDto,
  CreateAgentDto,
  CreateCategoryDto,
  CreateKbArticleDto,
  UpdateAgentDto,
  UpdateCategoryDto,
  UpdateKbArticleDto,
  UpdateSettingsDto,
  UpdateSlaPolicyDto,
} from "./dto/admin.dto";
import { AnalyticsQueryDto } from "./dto/agent.dto";

@ApiTags("Support (Admin)")
@ApiBearerAuth()
@Controller("admin/support")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(
  UserRole.SUPERUSER,
  UserRole.ADMIN,
  UserRole.ADMIN1,
  UserRole.ADMIN2,
  UserRole.ADMIN3,
  UserRole.SUPERVISOR_VERIFICATION_ADMIN,
)
export class SupportAdminController {
  constructor(
    private readonly admin: SupportAdminService,
    private readonly config: SupportConfigService,
    private readonly kb: SupportKbService,
  ) {}

  @Get("dashboard")
  @ApiOperation({ summary: "Support operations dashboard" })
  dashboard(@Req() req: any) {
    return this.admin.dashboard(actorFromRequest(req));
  }

  @Get("tickets")
  @ApiOperation({ summary: "All tickets with the full filter set" })
  tickets(@Req() req: any, @Query() query: AdminTicketQueryDto) {
    return this.admin.listTickets(actorFromRequest(req), query);
  }

  @Get("tickets/:id")
  @ApiOperation({ summary: "Admin ticket detail (all messages, notes included)" })
  ticket(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.admin.getTicket(actorFromRequest(req), id);
  }

  @Get("agents")
  @ApiOperation({ summary: "Support agents with workload" })
  agents(@Req() req: any) {
    return this.admin.listAgents(actorFromRequest(req));
  }

  @Post("agents")
  @ApiOperation({ summary: "Create a CustomerCareAgent (generated password when omitted)" })
  createAgent(@Req() req: any, @Body() dto: CreateAgentDto) {
    return this.admin.createAgent(actorFromRequest(req), dto);
  }

  @Patch("agents/:id")
  @ApiOperation({ summary: "Update a support agent profile" })
  updateAgent(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateAgentDto,
  ) {
    return this.admin.updateAgent(actorFromRequest(req), id, dto);
  }

  @Patch("agents/:id/activate")
  @ApiOperation({ summary: "Activate a support agent" })
  activateAgent(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.admin.activateAgent(actorFromRequest(req), id);
  }

  @Patch("agents/:id/deactivate")
  @ApiOperation({ summary: "Deactivate an agent and requeue their open tickets" })
  deactivateAgent(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.admin.deactivateAgent(actorFromRequest(req), id);
  }

  @Post("tickets/:id/assign")
  @ApiOperation({ summary: "Assign or unassign a ticket (agentId: null unassigns)" })
  assignTicket(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: AdminAssignTicketDto,
  ) {
    return this.admin.assignTicket(
      actorFromRequest(req),
      id,
      dto.agentId === undefined ? undefined : dto.agentId,
    );
  }

  @Get("analytics")
  @ApiOperation({ summary: "Support analytics" })
  analytics(@Req() req: any, @Query() query: AnalyticsQueryDto) {
    return this.admin.analytics(actorFromRequest(req), query);
  }

  @Get("feedback")
  @ApiOperation({ summary: "Feedback aggregate and recent entries" })
  feedback(@Req() req: any) {
    return this.admin.feedbackOverview(actorFromRequest(req));
  }

  @Get("categories")
  @ApiOperation({ summary: "All support categories" })
  categories(@Req() req: any) {
    return this.config.listCategories(false);
  }

  @Post("categories")
  @ApiOperation({ summary: "Create a support category" })
  createCategory(@Req() req: any, @Body() dto: CreateCategoryDto) {
    return this.config.createCategory(dto);
  }

  @Patch("categories/:id")
  @ApiOperation({ summary: "Update a support category" })
  updateCategory(
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateCategoryDto,
  ) {
    return this.config.updateCategory(id, dto);
  }

  @Get("sla")
  @ApiOperation({ summary: "SLA policies and settings" })
  async sla() {
    return {
      policies: await this.config.listPolicies(),
      settings: await this.config.getSettings(),
    };
  }

  @Put("sla/:priority")
  @ApiOperation({ summary: "Update the SLA policy for a priority" })
  async updateSla(
    @Req() req: any,
    @Param("priority") priority: string,
    @Body() dto: UpdateSlaPolicyDto,
  ) {
    const actor = actorFromRequest(req);
    return this.config.updatePolicy(priority.toUpperCase(), dto, actor.userId);
  }

  @Get("settings")
  @ApiOperation({ summary: "Support settings" })
  settings() {
    return this.config.getSettings();
  }

  @Patch("settings")
  @ApiOperation({ summary: "Update support settings" })
  updateSettings(@Body() dto: UpdateSettingsDto) {
    return this.config.updateSettings(dto as any);
  }

  @Get("kb/articles")
  @ApiOperation({ summary: "All knowledge base articles (drafts included)" })
  kbArticles() {
    return this.kb.listAll();
  }

  @Post("kb/articles")
  @ApiOperation({ summary: "Create a knowledge base article" })
  createKbArticle(@Req() req: any, @Body() dto: CreateKbArticleDto) {
    return this.kb.create(dto, actorFromRequest(req) as any);
  }

  @Patch("kb/articles/:id")
  @ApiOperation({ summary: "Update a knowledge base article" })
  updateKbArticle(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: UpdateKbArticleDto,
  ) {
    return this.kb.update(id, dto, actorFromRequest(req) as any);
  }

  @Post("kb/articles/:id/publish")
  @ApiOperation({ summary: "Publish a knowledge base article" })
  publishKbArticle(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.kb.publish(id, actorFromRequest(req) as any);
  }

  @Post("kb/articles/:id/unpublish")
  @ApiOperation({ summary: "Unpublish a knowledge base article" })
  unpublishKbArticle(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.kb.unpublish(id, actorFromRequest(req) as any);
  }
}
