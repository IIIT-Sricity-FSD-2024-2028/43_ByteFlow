import { Module } from "@nestjs/common";
import { NotificationsModule } from "../notifications/notifications.module";
import { SupportAdminController } from "./support-admin.controller";
import { SupportAgentController } from "./support-agent.controller";
import { SupportCustomerController } from "./support-customer.controller";
import { SupportAccessService } from "./support.access";
import { SupportAdminService } from "./support-admin.service";
import { SupportAgentService } from "./support-agent.service";
import { SupportAttachmentsService } from "./support-attachments.service";
import { SupportConfigService } from "./support-config.service";
import { SupportKbService } from "./support-kb.service";
import { SupportNotificationsService } from "./support-notifications.service";
import { SupportSlaService } from "./support-sla.service";
import { SupportTicketsService } from "./support-tickets.service";
import { supportReposProvider } from "./support.providers";

/**
 * Customer Care & Support module.
 *
 * Deliberately no FarmerOnboardingGuard: a farmer locked out of their account
 * ("I cannot log in", "the payment page is broken") is exactly the person who
 * needs support. Only JwtAuthGuard + RolesGuard + per-ticket access checks.
 */
@Module({
  imports: [NotificationsModule],
  controllers: [
    SupportCustomerController,
    SupportAgentController,
    SupportAdminController,
  ],
  providers: [
    supportReposProvider,
    SupportAccessService,
    SupportConfigService,
    SupportNotificationsService,
    SupportSlaService,
    SupportAttachmentsService,
    SupportTicketsService,
    SupportAgentService,
    SupportAdminService,
    SupportKbService,
  ],
  exports: [SupportTicketsService, SupportConfigService],
})
export class SupportModule {}
