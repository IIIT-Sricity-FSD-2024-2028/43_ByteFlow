/**
 * Shared Help & Support components.
 *
 * Every component is presentational: the caller owns the API call. Props are
 * documented in each file's header comment. Import from here rather than the
 * individual files so the agent/admin cards and the customer pages stay in
 * sync:
 *
 *   import { TicketList, TicketFilters } from '../components';
 *
 * The constants/helpers re-exported here are safe for any support surface.
 */
export { default as TicketStatusBadge } from './TicketStatusBadge';
export { default as TicketPriorityBadge } from './TicketPriorityBadge';
export { default as TicketList } from './TicketList';
export { default as TicketFilters } from './TicketFilters';
export { default as TicketConversation } from './TicketConversation';
export { default as MessageComposer } from './MessageComposer';
export { default as AttachmentUploader, SUPPORT_ACCEPT, SUPPORT_MAX_BYTES } from './AttachmentUploader';
export { default as AttachmentList } from './AttachmentList';
export { default as InternalNoteComposer } from './InternalNoteComposer';
export { default as TicketAssignmentDialog } from './TicketAssignmentDialog';
export { default as TicketHistoryTimeline } from './TicketHistoryTimeline';
export { default as AgentWorkloadCard } from './AgentWorkloadCard';
export { default as SupportMetrics } from './SupportMetrics';
export { default as EmptyState } from './EmptyState';
export { default as Pagination } from './Pagination';
export { default as useSupportQuery } from './useSupportQuery';

export {
  STATUS_META,
  STATUS_OPTIONS,
  PRIORITY_META,
  PRIORITY_OPTIONS,
  SORT_OPTIONS,
  formatDate,
  formatDateTime,
  formatFileSize,
  humanize,
  isInternalMessage,
  lastResponseAt,
  messageAuthor,
  normalizeList,
  normalizePage,
  normalizeTicketDetail,
  roleLabel,
  ticketAgent,
  ticketAgentName,
  ticketCategoryId,
  ticketCategoryName,
  ticketCustomerName,
  ticketReference,
  timeAgo,
  toDate,
} from './formatters';
