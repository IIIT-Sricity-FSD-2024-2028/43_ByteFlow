/**
 * Display helpers shared by every Help & Support screen.
 *
 * The support DTOs come from three controllers (customer, agent, admin) and the
 * backend may expose a relation either nested (`category: { id, name }`) or
 * flattened (`categoryId` / `categoryName`). Every accessor here accepts both so
 * a component never crashes on a shape it did not expect.
 */

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const DATE_FORMATTER = new Intl.DateTimeFormat(undefined, {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

export function toDate(value) {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** "12 Nov 2026, 14:05" in the viewer's local timezone (the API sends UTC). */
export function formatDateTime(value) {
  const date = toDate(value);
  return date ? DATE_TIME_FORMATTER.format(date) : '—';
}

/** "12 Nov 2026" in the viewer's local timezone. */
export function formatDate(value) {
  const date = toDate(value);
  return date ? DATE_FORMATTER.format(date) : '—';
}

/** Compact relative time, falling back to an absolute date after a week. */
export function timeAgo(value) {
  const date = toDate(value);
  if (!date) return '—';
  const seconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (seconds < 45) return 'just now';
  if (seconds < 3600) return `${Math.max(1, Math.round(seconds / 60))} min ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h ago`;
  if (seconds < 7 * 86400) return `${Math.round(seconds / 86400)} d ago`;
  return formatDate(date);
}

export function formatFileSize(bytes) {
  const size = Number(bytes);
  if (!Number.isFinite(size) || size <= 0) return '';
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(0)} KB`;
  return `${(size / (1024 * 1024)).toFixed(1)} MB`;
}

export function humanize(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export const STATUS_META = {
  OPEN: { label: 'Open', tone: 'info', description: 'Waiting for a support agent to pick it up.' },
  IN_PROGRESS: { label: 'In progress', tone: 'info', description: 'A support agent is working on it.' },
  WAITING_FOR_CUSTOMER: {
    label: 'Waiting for customer',
    tone: 'warning',
    description: 'Support needs more information from you.',
  },
  RESOLVED: { label: 'Resolved', tone: 'success', description: 'Support marked this ticket resolved.' },
  CLOSED: { label: 'Closed', tone: 'neutral', description: 'This ticket is closed.' },
};

export const STATUS_OPTIONS = Object.entries(STATUS_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

export const PRIORITY_META = {
  LOW: { label: 'Low', tone: 'low', rank: 1 },
  MEDIUM: { label: 'Medium', tone: 'medium', rank: 2 },
  HIGH: { label: 'High', tone: 'high', rank: 3 },
  URGENT: { label: 'Urgent', tone: 'urgent', rank: 4 },
};

export const PRIORITY_OPTIONS = Object.entries(PRIORITY_META).map(([value, meta]) => ({
  value,
  label: meta.label,
}));

// Matches TicketQueryDto's whitelist in backend/src/support/dto/ticket.dto.ts.
export const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'updated', label: 'Recently updated' },
  { value: 'activity', label: 'Recent activity' },
  { value: 'priority', label: 'Highest priority' },
];

export const ROLE_LABELS = {
  Farmer: 'Farmer',
  Worker: 'Worker',
  Supervisor: 'Supervisor',
  CustomerCareAgent: 'Support agent',
  Superuser: 'Superuser',
  Admin: 'Admin',
  Admin1: 'Admin',
  Admin2: 'Admin',
  Admin3: 'Admin',
};

export function roleLabel(role) {
  return ROLE_LABELS[role] || humanize(role) || 'Support';
}

/** 'BF-SUP-000123' when present, else a readable fallback. */
export function ticketReference(ticket) {
  if (!ticket) return '—';
  return ticket.ticketNumber || ticket.reference || ticket.ticket_number || (ticket.id ? `#${ticket.id}` : '—');
}

function relationName(relation, ...flatKeys) {
  if (relation && typeof relation === 'object') {
    const name = relation.name || relation.title || relation.fullName;
    if (name) return name;
  }
  for (const key of flatKeys) {
    if (relation && typeof relation === 'string' && key === '__relation__') return relation;
  }
  return null;
}

export function ticketCategoryName(ticket) {
  if (!ticket) return '';
  return (
    relationName(ticket.category, '__relation__') ||
    relationName(ticket.supportCategory) ||
    ticket.categoryName ||
    ticket.category_name ||
    ''
  );
}

export function ticketCategoryId(ticket) {
  if (!ticket) return null;
  const category = ticket.category || ticket.supportCategory;
  return ticket.categoryId ?? ticket.category_id ?? (category && typeof category === 'object' ? category.id : null);
}

export function ticketAgentName(ticket) {
  if (!ticket) return '';
  return (
    relationName(ticket.assignedAgent) ||
    relationName(ticket.agent) ||
    ticket.assignedAgentName ||
    ticket.assigned_agent_name ||
    ticket.agentName ||
    ''
  );
}

export function ticketAgent(ticket) {
  if (!ticket) return null;
  const agent = ticket.assignedAgent || ticket.agent;
  if (agent && typeof agent === 'object') return agent;
  const name = ticketAgentName(ticket);
  return name ? { id: ticket.assignedAgentId ?? ticket.assigned_agent_id, name } : null;
}

export function ticketCustomerName(ticket) {
  if (!ticket) return '';
  return (
    relationName(ticket.customer) ||
    relationName(ticket.customerUser) ||
    ticket.customerName ||
    ticket.customer_name ||
    ''
  );
}

/** Best-effort "last response" timestamp across customer/agent DTO shapes. */
export function lastResponseAt(ticket) {
  if (!ticket) return null;
  return (
    ticket.lastAgentMessageAt ||
    ticket.last_agent_message_at ||
    ticket.lastResponseAt ||
    ticket.last_response_at ||
    ticket.lastActivityAt ||
    ticket.last_activity_at ||
    ticket.updatedAt ||
    null
  );
}

/** Normalise a list endpoint that may return an array or a paged object. */
export function normalizeList(payload, keys = []) {
  if (Array.isArray(payload)) return payload;
  if (!payload || typeof payload !== 'object') return [];
  const candidates = [...keys, 'items', 'results', 'data', 'articles', 'tickets', 'categories', 'agents'];
  for (const key of candidates) {
    if (Array.isArray(payload[key])) return payload[key];
  }
  return [];
}

/** Normalise `{ items, total, page, limit, totalPages }` from any server shape. */
export function normalizePage(payload, fallbackLimit = 10) {
  if (Array.isArray(payload)) {
    return {
      items: payload,
      total: payload.length,
      page: 1,
      limit: payload.length || fallbackLimit,
      totalPages: 1,
    };
  }
  const items = normalizeList(payload, ['items', 'tickets', 'results']);
  const limit = Number(payload?.limit) > 0 ? Number(payload.limit) : fallbackLimit;
  const total = Number.isFinite(Number(payload?.total)) ? Number(payload.total) : items.length;
  const page = Number(payload?.page) > 0 ? Number(payload.page) : 1;
  const totalPages =
    Number(payload?.totalPages) > 0 ? Number(payload.totalPages) : Math.max(1, Math.ceil(total / limit));
  return { items, total, page, limit, totalPages };
}

/** Ticket detail may be returned flat or wrapped with its collections. */
export function normalizeTicketDetail(payload) {
  if (!payload) {
    return { ticket: null, messages: [], attachments: [], history: [], feedback: null, unreadCount: 0 };
  }
  const ticket = payload.ticket || payload;
  return {
    ticket,
    messages: payload.messages || ticket.messages || [],
    attachments: payload.attachments || ticket.attachments || [],
    history: payload.history || ticket.history || [],
    // The customer detail endpoint returns feedback as a sibling of the ticket.
    feedback: payload.feedback ?? ticket.feedback ?? null,
    unreadCount: Number(payload.unreadCount ?? ticket.unreadCount ?? 0) || 0,
  };
}

/** A message is internal when the API says so — customers must never see it. */
export function isInternalMessage(message) {
  return String(message?.visibility || '').toUpperCase() === 'INTERNAL';
}

export function messageAuthor(message, currentUserId) {
  if (!message) return 'Support';
  if (currentUserId !== undefined && currentUserId !== null && message.senderUserId != null) {
    if (Number(message.senderUserId) === Number(currentUserId)) return 'You';
  }
  return (
    message.senderName ||
    message.sender?.name ||
    message.authorName ||
    roleLabel(message.senderRole) ||
    'Support'
  );
}
