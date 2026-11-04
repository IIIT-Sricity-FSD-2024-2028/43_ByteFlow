import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Req,
  Res,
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
import { SupportConfigService } from "./support-config.service";
import { SupportKbService } from "./support-kb.service";
import { SupportTicketsService } from "./support-tickets.service";
import { supportMulterOptions } from "./support.multer";
import {
  CreateMessageDto,
  CreateTicketDto,
  FeedbackDto,
  ReopenTicketDto,
  TicketQueryDto,
} from "./dto/ticket.dto";
import { KbQueryDto } from "./dto/admin.dto";

@ApiTags("Support (Customer)")
@ApiBearerAuth()
@Controller("support")
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.FARMER, UserRole.WORKER, UserRole.SUPERVISOR)
export class SupportCustomerController {
  constructor(
    private readonly tickets: SupportTicketsService,
    private readonly config: SupportConfigService,
    private readonly kb: SupportKbService,
  ) {}

  @Get("categories")
  // Reference data: customers pick from it, agents filter by it, admins manage
  // it. Reading is safe for every support-capable role.
  @Roles(
    UserRole.FARMER,
    UserRole.WORKER,
    UserRole.SUPERVISOR,
    UserRole.CUSTOMER_CARE_AGENT,
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  )
  @ApiOperation({ summary: "Active support categories" })
  categories() {
    return this.config.listCategories(true);
  }

  @Get("summary")
  @ApiOperation({ summary: "Support summary for the signed-in customer" })
  summary(@Req() req: any) {
    return this.tickets.getCustomerSummary(actorFromRequest(req));
  }

  @Get("kb")
  @Roles(
    UserRole.FARMER,
    UserRole.WORKER,
    UserRole.SUPERVISOR,
    UserRole.CUSTOMER_CARE_AGENT,
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  )
  @ApiOperation({ summary: "Published knowledge base articles" })
  knowledgeBase(@Query() query: KbQueryDto) {
    return this.kb.listPublished(query);
  }

  @Get("kb/:slug")
  @Roles(
    UserRole.FARMER,
    UserRole.WORKER,
    UserRole.SUPERVISOR,
    UserRole.CUSTOMER_CARE_AGENT,
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  )
  @ApiOperation({ summary: "Published knowledge base article by slug" })
  knowledgeArticle(@Param("slug") slug: string) {
    return this.kb.getPublishedBySlug(slug);
  }

  @Post("tickets")
  @ApiOperation({ summary: "Create a support ticket" })
  createTicket(@Req() req: any, @Body() dto: CreateTicketDto) {
    return this.tickets.createTicket(actorFromRequest(req), dto);
  }

  @Get("tickets")
  @ApiOperation({ summary: "List the caller's own tickets" })
  listTickets(@Req() req: any, @Query() query: TicketQueryDto) {
    return this.tickets.listCustomerTickets(actorFromRequest(req), query);
  }

  @Get("tickets/:id")
  @ApiOperation({
    summary: "Ticket detail (customer-visible messages and attachments only)",
  })
  ticket(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.tickets.getCustomerTicket(actorFromRequest(req), id);
  }

  @Get("tickets/:id/messages")
  @ApiOperation({ summary: "Customer-visible messages (internal notes filtered in SQL)" })
  messages(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.tickets.getCustomerMessages(actorFromRequest(req), id);
  }

  @Post("tickets/:id/messages")
  @ApiOperation({ summary: "Reply to the caller's own ticket" })
  addMessage(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: CreateMessageDto,
  ) {
    return this.tickets.addCustomerMessage(actorFromRequest(req), id, dto.body);
  }

  @Post("tickets/:id/attachments")
  @UseInterceptors(FileInterceptor("file", supportMulterOptions))
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { file: { type: "string", format: "binary" } },
    },
  })
  @ApiOperation({ summary: "Upload a customer-visible attachment" })
  uploadAttachment(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.tickets.uploadCustomerAttachment(actorFromRequest(req), id, file);
  }

  @Get("tickets/:id/attachments/:attachmentId")
  // The URL is shared by every support surface (customer portal, agent
  // workspace, admin console); `SupportAccessService` decides per caller
  // whether this attachment is visible to them (audit D-04).
  @Roles(
    UserRole.FARMER,
    UserRole.WORKER,
    UserRole.SUPERVISOR,
    UserRole.CUSTOMER_CARE_AGENT,
    UserRole.SUPERUSER,
    UserRole.ADMIN,
    UserRole.SUPERVISOR_VERIFICATION_ADMIN,
  )
  @ApiOperation({ summary: "Download an authorised attachment" })
  async downloadAttachment(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Param("attachmentId", ParseIntPipe) attachmentId: number,
    @Res() res: any,
  ) {
    const file = await this.tickets.downloadAttachment(
      actorFromRequest(req),
      id,
      attachmentId,
    );
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="${String(file.originalFilename).replace(/["\r\n]/g, "")}"`,
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.sendFile(file.absolutePath);
  }

  @Post("tickets/:id/confirm-resolution")
  @ApiOperation({ summary: "Confirm the resolution (RESOLVED → CLOSED)" })
  confirmResolution(@Req() req: any, @Param("id", ParseIntPipe) id: number) {
    return this.tickets.confirmResolution(actorFromRequest(req), id);
  }

  @Post("tickets/:id/reopen")
  @ApiOperation({ summary: "Reopen a resolved ticket within the reopen window" })
  reopen(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: ReopenTicketDto,
  ) {
    return this.tickets.reopenByCustomer(actorFromRequest(req), id, dto);
  }

  @Post("tickets/:id/feedback")
  @ApiOperation({ summary: "Submit feedback once for a resolved/closed ticket" })
  feedback(
    @Req() req: any,
    @Param("id", ParseIntPipe) id: number,
    @Body() dto: FeedbackDto,
  ) {
    return this.tickets.submitFeedback(actorFromRequest(req), id, dto);
  }
}
