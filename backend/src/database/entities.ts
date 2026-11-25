import { REFERENCE_ENTITIES } from "../crop-planning/entities/reference.entities";
import { PLAN_ENTITIES } from "../crop-planning/entities/plan.entities";
import { User } from "../users/entities/user.entity";
import { Farmer } from "../farmers/entities/farmer.entity";
import { Crop } from "../crops/entities/crop.entity";
import { Task, TaskWorker } from "../tasks/entities/task.entity";
import { TaskTip } from "../tasks/entities/task-tip.entity";
import { Attendance } from "../attendance/entities/attendance.entity";
import { Wage } from "../wages/entities/wage.entity";
import { Leave } from "../leaves/entities/leave.entity";
import { Resource } from "../resources/entities/resource.entity";
import { Issue } from "../issues/entities/issue.entity";
import { Inspection } from "../inspections/entities/inspection.entity";
import { InspectionRequest } from "../inspections/entities/inspection-request.entity";
import { Suggestion } from "../suggestions/entities/suggestion.entity";
import { WorkerPayment } from "../worker-payments/entities/worker-payment.entity";
import { Message } from "../messages/entities/message.entity";
import { Finance } from "../finance/entities/finance.entity";
import { SecurityEvent } from "../security-events/entities/security-event.entity";
import { TechnicalError } from "../technical-errors/entities/technical-error.entity";
import {
  OperationalAlert,
} from "../operations/entities/operational-alert.entity";
import {
  OperationalIncident,
} from "../operations/entities/operational-incident.entity";
import { SystemError } from "../operations/entities/system-error.entity";
import {
  RolePermission,
  UserPermission,
} from "../permissions/entities/permission.entity";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { Payment } from "../payments/entities/payment.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { WorkerFarmerRequest } from "../worker-farmer-requests/entities/worker-farmer-request.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { VerificationDocument } from "../verifications/entities/verification-document.entity";
import { VerificationSubmission } from "../verifications/entities/verification-submission.entity";
import { VerificationDocumentReview } from "../verifications/entities/verification-document-review.entity";
import { VerificationIdentityCheck } from "../verifications/entities/verification-identity-check.entity";
import { VerificationInfoRequest } from "../verifications/entities/verification-info-request.entity";
import { ReferenceDegree } from "../reference/entities/reference-degree.entity";
import { ReferenceInstitution } from "../reference/entities/reference-institution.entity";
import { AdminAuditLog } from "../admin/entities/admin-audit-log.entity";
import { Escalation } from "../admin/entities/escalation.entity";
import { VerificationAuditLog } from "../verification-admin/entities/verification-audit-log.entity";
import { SystemLogRecord } from "../common/logging/entities/system-log.entity";
import { SystemEventRecord } from "../common/logging/entities/system-event.entity";
import { ApiHealthRecord } from "../common/logging/entities/api-health-record.entity";
import { FarmLocation } from "../farm-weather/entities/farm-location.entity";
import { WeatherWarning } from "../farm-weather/entities/weather-warning.entity";
import { MigrationArchive } from "./entities/migration-archive.entity";
import { MigrationQuarantine } from "./entities/migration-quarantine.entity";
import { SupportCategory } from "../support/entities/support-category.entity";
import { SupportTicket } from "../support/entities/support-ticket.entity";
import { SupportMessage } from "../support/entities/support-message.entity";
import { SupportAttachment } from "../support/entities/support-attachment.entity";
import { SupportTicketHistory } from "../support/entities/support-ticket-history.entity";
import { SupportFeedback } from "../support/entities/support-feedback.entity";
import { SupportSlaPolicy } from "../support/entities/support-sla-policy.entity";
import { SupportSettings } from "../support/entities/support-settings.entity";
import { SupportKbArticle } from "../support/entities/support-kb-article.entity";
import { RatingProfile } from "../ratings/entities/rating-profile.entity";
import { RatingEvaluation } from "../ratings/entities/rating-evaluation.entity";
import { RatingTransaction } from "../ratings/entities/rating-transaction.entity";
import { RatingPenalty } from "../ratings/entities/rating-penalty.entity";
import { RatingConfiguration } from "../ratings/entities/rating-configuration.entity";

export const ALL_ENTITIES = [
  User,
  Farmer,
  Crop,
  Task,
  TaskWorker,
  TaskTip,
  Attendance,
  Wage,
  Leave,
  Resource,
  Issue,
  Inspection,
  InspectionRequest,
  Suggestion,
  WorkerPayment,
  Message,
  Finance,
  SecurityEvent,
  TechnicalError,
  OperationalAlert,
  OperationalIncident,
  SystemError,
  RolePermission,
  UserPermission,
  Supervision,
  Payment,
  Notification,
  WorkerFarmerRequest,
  SupervisorVerification,
  VerificationDocument,
  VerificationSubmission,
  VerificationDocumentReview,
  VerificationIdentityCheck,
  VerificationInfoRequest,
  ReferenceDegree,
  ReferenceInstitution,
  AdminAuditLog,
  Escalation,
  VerificationAuditLog,
  SystemLogRecord,
  SystemEventRecord,
  ApiHealthRecord,
  MigrationArchive,
  MigrationQuarantine,
  SupportCategory,
  SupportTicket,
  SupportMessage,
  SupportAttachment,
  SupportTicketHistory,
  SupportFeedback,
  SupportSlaPolicy,
  SupportSettings,
  SupportKbArticle,
  FarmLocation,
  WeatherWarning,
  RatingProfile,
  RatingEvaluation,
  RatingTransaction,
  RatingPenalty,
  RatingConfiguration,
  ...REFERENCE_ENTITIES,
  ...PLAN_ENTITIES,
];
