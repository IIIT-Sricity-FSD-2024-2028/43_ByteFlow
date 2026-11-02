import { useEffect, useId, useRef, useState } from 'react';
import { normalizeList, ticketReference } from './formatters';
import styles from './TicketAssignmentDialog.module.css';

/**
 * TicketAssignmentDialog — assign/transfer picker for the agent and admin surfaces.
 *
 * Props:
 *  - open: boolean
 *  - ticket: optional ticket DTO (only used for the reference/subject preview)
 *  - agents: [{ id, name, email, openTickets }] assignable agents from the API
 *  - currentAgentId: pre-selects the current assignee
 *  - onClose(): close handler (Escape, backdrop and Cancel all call this)
 *  - onAssign(agentId): async handler; runs the assign/transfer endpoint. Errors
 *    are surfaced inside the dialog and the dialog stays open.
 *  - title / confirmLabel / busyLabel
 *  - allowUnassign + onUnassign(): optional admin-only "leave unassigned"
 *
 * The dialog is presentational; the caller owns the API call so agent and admin
 * can point it at different endpoints.
 */
export default function TicketAssignmentDialog({
  open,
  ticket,
  agents = [],
  currentAgentId,
  onClose,
  onAssign,
  title = 'Assign ticket',
  confirmLabel = 'Assign ticket',
  allowUnassign = false,
  onUnassign,
}) {
  const [agentId, setAgentId] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const selectRef = useRef(null);
  const titleId = useId();
  const errorId = useId();
  // Accept either a plain array or the API's wrapper object ({ agents: [...] }).
  const agentList = Array.isArray(agents) ? agents : normalizeList(agents, ['agents', 'items']);

  useEffect(() => {
    if (!open) return undefined;
    setAgentId(currentAgentId ? String(currentAgentId) : '');
    setError('');
    setBusy(false);
    const timer = window.setTimeout(() => selectRef.current?.focus(), 30);
    function handleKeyDown(event) {
      if (event.key === 'Escape') onClose?.();
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('keydown', handleKeyDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, currentAgentId]);

  if (!open) return null;

  async function handleSubmit(event) {
    event.preventDefault();
    if (busy) return;
    if (!agentId) {
      setError('Choose an agent first.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      await onAssign?.(Number(agentId) || agentId);
      onClose?.();
    } catch (err) {
      setError(err?.message || 'The ticket could not be assigned. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={styles.overlay} role="presentation" onMouseDown={() => !busy && onClose?.()}>
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <h3 id={titleId} className={styles.title}>
          {title}
        </h3>
        {ticket ? (
          <p className={styles.ticketLine}>
            <span className={styles.ref}>{ticketReference(ticket)}</span>
            {ticket.subject ? <span className={styles.subject}>{ticket.subject}</span> : null}
          </p>
        ) : null}

        <form onSubmit={handleSubmit}>
          <div className={styles.field}>
            <label htmlFor={`${titleId}-agent`} className={styles.label}>
              Assign to
            </label>
            <select
              id={`${titleId}-agent`}
              ref={selectRef}
              className="input"
              value={agentId}
              onChange={(event) => setAgentId(event.target.value)}
              disabled={busy}
              aria-invalid={Boolean(error) || undefined}
              aria-describedby={error ? errorId : undefined}
            >
              <option value="">Select an agent…</option>
              {agentList.map((agent) => (
                <option key={agent.id} value={agent.id}>
                  {agent.name || `Agent #${agent.id}`}
                  {Number.isFinite(Number(agent.openTickets)) ? ` — ${agent.openTickets} open` : ''}
                  {agent.status && agent.status !== 'active' ? ` (${agent.status})` : ''}
                </option>
              ))}
            </select>
          </div>

          {error ? (
            <p id={errorId} className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          <div className={styles.actions}>
            {allowUnassign && onUnassign ? (
              <button
                type="button"
                className="btn-secondary btn-small"
                onClick={async () => {
                  setBusy(true);
                  setError('');
                  try {
                    await onUnassign();
                    onClose?.();
                  } catch (err) {
                    setError(err?.message || 'The ticket could not be unassigned.');
                  } finally {
                    setBusy(false);
                  }
                }}
                disabled={busy}
              >
                Leave unassigned
              </button>
            ) : null}
            <span className={styles.spacer} />
            <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
              Cancel
            </button>
            <button type="submit" className="btn-primary" disabled={busy || !agentList.length}>
              {busy ? 'Saving…' : confirmLabel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
