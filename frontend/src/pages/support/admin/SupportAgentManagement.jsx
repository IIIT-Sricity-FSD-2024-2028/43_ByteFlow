import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import SupportMetrics from '../components/SupportMetrics';
import { formatDate } from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import AdminModal from './AdminModal';
import {
  agentIsActive,
  agentWorkload,
  copyText,
  errorMessage,
  formatMinutes,
  formatNumber,
  sortAgents,
} from './adminHelpers';
import styles from './adminSupport.module.css';

const EMPTY_FORM = { name: '', email: '', phone: '', password: '', jobTitle: 'Customer Care Agent' };

/**
 * SupportAgentManagement — GET/POST/PATCH /admin/support/agents.
 *
 * Create returns `generatedPassword` exactly once when the admin leaves the
 * password blank; it is rendered in a copyable panel and never logged.
 * Deactivating returns `reassignedTickets` — the number of open tickets the
 * backend returned to the unassigned queue — which is reported back to the admin.
 */
export default function SupportAgentManagement() {
  const agentsQuery = useSupportQuery(() => api.getSupportAgents(), []);
  const [search, setSearch] = useState('');
  const [banner, setBanner] = useState(null);
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  const [createOpen, setCreateOpen] = useState(false);
  const [createForm, setCreateForm] = useState(EMPTY_FORM);
  const [createBusy, setCreateBusy] = useState(false);
  const [createError, setCreateError] = useState('');

  const [editTarget, setEditTarget] = useState(null);
  const [editForm, setEditForm] = useState(EMPTY_FORM);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState('');

  const [confirmTarget, setConfirmTarget] = useState(null);
  const [confirmBusy, setConfirmBusy] = useState(false);

  const agents = normalizeAgents(agentsQuery.data);
  const sorted = sortAgents(agents);

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return sorted;
    return sorted.filter((agent) =>
      [agent.name, agent.email, agent.phone, agent.jobTitle].some((value) =>
        String(value || '').toLowerCase().includes(term),
      ),
    );
  }, [sorted, search]);

  const totals = agents.reduce(
    (acc, agent) => {
      const counts = agentWorkload(agent);
      acc.active += agentIsActive(agent) ? 1 : 0;
      acc.open += counts.active;
      acc.resolved += counts.resolved;
      return acc;
    },
    { active: 0, open: 0, resolved: 0 },
  );

  const metrics = [
    { key: 'total', label: 'Support agents', value: formatNumber(agents.length) },
    { key: 'active', label: 'Active', value: formatNumber(totals.active), tone: 'success' },
    { key: 'open', label: 'Tickets in hand', value: formatNumber(totals.open), tone: 'warning' },
    { key: 'resolved', label: 'Resolved by agents', value: formatNumber(totals.resolved), tone: 'primary' },
  ];

  const firstLoad = agentsQuery.loading && !agentsQuery.data;
  const failed = Boolean(agentsQuery.error) && !agentsQuery.data;

  function openCreate() {
    setCreateForm(EMPTY_FORM);
    setCreateError('');
    setCreateOpen(true);
  }

  function openEdit(agent) {
    setEditTarget(agent);
    setEditError('');
    setEditForm({
      name: agent.name || '',
      email: agent.email || '',
      phone: agent.phone || '',
      password: '',
      jobTitle: agent.jobTitle || '',
    });
  }

  async function handleCreate(event) {
    event.preventDefault();
    if (createBusy) return;
    const validation = validateAgentForm(createForm, { requirePassword: false });
    if (validation) {
      setCreateError(validation);
      return;
    }
    setCreateBusy(true);
    setCreateError('');
    try {
      const payload = {
        name: createForm.name.trim(),
        email: createForm.email.trim().toLowerCase(),
        ...(createForm.phone.trim() ? { phone: createForm.phone.trim() } : {}),
        ...(createForm.password ? { password: createForm.password } : {}),
        ...(createForm.jobTitle.trim() ? { jobTitle: createForm.jobTitle.trim() } : {}),
      };
      const result = await api.createSupportAgent(payload);
      const agent = result?.agent || result;
      const password = result?.generatedPassword || '';
      setCreateOpen(false);
      setCreateForm(EMPTY_FORM);
      setCopied(false);
      setCreated({ name: agent?.name || payload.name, email: agent?.email || payload.email, password });
      setBanner({
        tone: 'success',
        title: 'Agent created',
        text: password
          ? 'Share the generated password with the agent now — it is shown only once.'
          : `${payload.email} can sign in with the password you set.`,
      });
      await agentsQuery.reload({ silent: true });
    } catch (error) {
      setCreateError(errorMessage(error, 'The agent could not be created.'));
    } finally {
      setCreateBusy(false);
    }
  }

  async function handleEdit(event) {
    event.preventDefault();
    if (editBusy || !editTarget) return;
    if (!editForm.name.trim() || !editForm.email.trim()) {
      setEditError('Name and email are required.');
      return;
    }
    setEditBusy(true);
    setEditError('');
    try {
      const payload = {
        name: editForm.name.trim(),
        email: editForm.email.trim().toLowerCase(),
        phone: editForm.phone.trim(),
        jobTitle: editForm.jobTitle.trim(),
      };
      await api.updateSupportAgent(editTarget.id, payload);
      setBanner({ tone: 'success', title: 'Profile saved', text: `${payload.name}'s profile was updated.` });
      setEditTarget(null);
      await agentsQuery.reload({ silent: true });
    } catch (error) {
      setEditError(errorMessage(error, 'The profile could not be saved.'));
    } finally {
      setEditBusy(false);
    }
  }

  async function handleConfirm() {
    if (!confirmTarget || confirmBusy) return;
    const { agent, action } = confirmTarget;
    setConfirmBusy(true);
    try {
      const result = await api.setSupportAgentActive(agent.id, action === 'activate');
      const returned = Number(result?.reassignedTickets ?? result?.requeuedTickets ?? 0) || 0;
      setConfirmTarget(null);
      setBanner(
        action === 'activate'
          ? {
              tone: 'success',
              title: 'Agent reactivated',
              text: `${agent.name} can sign in and receive tickets again.`,
            }
          : {
              tone: 'success',
              title: 'Agent deactivated',
              text: returned
                ? `${agent.name} can no longer sign in. ${returned} open ticket${returned === 1 ? '' : 's'} returned to the unassigned queue.`
                : `${agent.name} can no longer sign in. They had no open tickets to return to the queue.`,
            },
      );
      await agentsQuery.reload({ silent: true });
    } catch (error) {
      setConfirmTarget(null);
      setBanner({ tone: 'error', title: 'The agent status could not be changed.', text: errorMessage(error) });
    } finally {
      setConfirmBusy(false);
    }
  }

  async function handleCopy() {
    if (!created?.password) return;
    const ok = await copyText(created.password);
    setCopied(ok);
    if (!ok) {
      setBanner({
        tone: 'warning',
        title: 'Copy failed',
        text: 'Select the password and copy it manually — the clipboard is blocked in this browser.',
      });
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>Support agents</h1>
          <p className={styles.subtitle}>
            Create customer care agents, keep their profiles correct and control who can sign in. Deactivating an agent
            returns their open tickets to the queue so no customer is left waiting.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button type="button" className="btn-secondary btn-small" onClick={() => agentsQuery.reload()}>
            Refresh
          </button>
          <button type="button" className="btn-primary btn-small" onClick={openCreate}>
            New agent
          </button>
        </div>
      </header>

      <AdminTabs />

      {banner ? (
        <AdminBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AdminBanner>
      ) : null}

      {created?.password ? (
        <section className={styles.secretPanel} aria-labelledby="generated-password-title">
          <span id="generated-password-title" className={styles.secretTitle}>
            Generated password for {created.name} — shown once
          </span>
          <div className={styles.secretValue}>
            <code className={styles.secretCode}>{created.password}</code>
            <button type="button" className="btn-secondary btn-small" onClick={handleCopy}>
              {copied ? 'Copied' : 'Copy password'}
            </button>
            <button type="button" className="btn-secondary btn-small" onClick={() => setCreated(null)}>
              I have saved it
            </button>
          </div>
          <span className={styles.hint}>
            Send it to {created.email} through a secure channel. The API will never return it again; if it is lost,
            deactivate the agent and create a new one.
          </span>
        </section>
      ) : null}

      {agentsQuery.error ? (
        <AdminBanner
          tone="error"
          title={agentsQuery.data ? 'Refresh failed — showing the last known list.' : 'Agents could not be loaded.'}
          actions={
            <button type="button" className="btn-secondary btn-small" onClick={() => agentsQuery.reload()}>
              Retry
            </button>
          }
        >
          {agentsQuery.error}
        </AdminBanner>
      ) : null}

      <SupportMetrics items={metrics} loading={firstLoad} emptyMessage="No support agents yet." />

      <section className={styles.card} aria-labelledby="agent-roster-title">
        <div className={styles.cardHead}>
          <h2 id="agent-roster-title" className={styles.cardTitle}>
            Agent roster
          </h2>
          <span className={styles.cardHint}>
            {visible.length} of {agents.length} shown
          </span>
        </div>

        <div className={styles.toolbar}>
          <div className={styles.toolbarField}>
            <label className={styles.label} htmlFor="agent-search">
              Search agents
            </label>
            <input
              id="agent-search"
              type="search"
              className={styles.input}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Name, email, phone or job title"
              maxLength={120}
            />
          </div>
          <span className={styles.toolbarSpacer} />
          <p className={styles.hint}>
            Workload, overdue and average-response figures are computed live by{' '}
            <code>GET /admin/support/agents</code>.
          </p>
        </div>

        {failed ? (
          <EmptyState
            tone="error"
            title="Agents could not be loaded"
            description={agentsQuery.error}
            actionLabel="Retry"
            onAction={() => agentsQuery.reload()}
          />
        ) : firstLoad ? (
          <div className={styles.state} role="status" aria-live="polite">
            <span className={styles.spinner} aria-hidden="true" />
            Loading agents…
          </div>
        ) : visible.length === 0 ? (
          <EmptyState
            title={agents.length ? 'No agent matches that search' : 'No support agents yet'}
            description={
              agents.length
                ? 'Clear the search box to see every agent.'
                : 'Create the first customer care agent to start assigning tickets.'
            }
            actionLabel={agents.length ? undefined : 'Create agent'}
            onAction={agents.length ? undefined : openCreate}
          />
        ) : (
          <div className={styles.cardGrid}>
            {visible.map((agent) => (
              <AgentRow
                key={agent.id}
                agent={agent}
                onEdit={() => openEdit(agent)}
                onToggle={() =>
                  setConfirmTarget({ agent, action: agentIsActive(agent) ? 'deactivate' : 'activate' })
                }
              />
            ))}
          </div>
        )}
      </section>

      {/* ------------------------------------------------------------ create */}
      <AdminModal
        open={createOpen}
        title="Create a support agent"
        description="The new user gets the CustomerCareAgent role and can sign in immediately. Leave the password blank to have the API generate one."
        size="md"
        busy={createBusy}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setCreateOpen(false)} disabled={createBusy}>
              Cancel
            </button>
            <button type="submit" form="create-agent-form" className="btn-primary" disabled={createBusy}>
              {createBusy ? 'Creating…' : 'Create agent'}
            </button>
          </>
        }
      >
        <form id="create-agent-form" className={styles.formGrid} onSubmit={handleCreate} noValidate>
          <TextField
            label="Full name"
            value={createForm.name}
            onChange={(value) => setCreateForm((form) => ({ ...form, name: value }))}
            required
            maxLength={120}
            autoFocus
            disabled={createBusy}
          />
          <TextField
            label="Email"
            type="email"
            value={createForm.email}
            onChange={(value) => setCreateForm((form) => ({ ...form, email: value }))}
            required
            maxLength={200}
            disabled={createBusy}
          />
          <TextField
            label="Phone"
            type="tel"
            value={createForm.phone}
            onChange={(value) => setCreateForm((form) => ({ ...form, phone: value }))}
            maxLength={20}
            hint="Optional, must be unique."
            disabled={createBusy}
          />
          <TextField
            label="Job title"
            value={createForm.jobTitle}
            onChange={(value) => setCreateForm((form) => ({ ...form, jobTitle: value }))}
            maxLength={120}
            disabled={createBusy}
          />
          <TextField
            label="Password"
            type="password"
            value={createForm.password}
            onChange={(value) => setCreateForm((form) => ({ ...form, password: value }))}
            hint="Optional. Minimum 6 characters — leave blank to auto-generate."
            maxLength={72}
            disabled={createBusy}
          />
          {createError ? (
            <p className={`${styles.fieldError} ${styles.fieldFull}`} role="alert">
              {createError}
            </p>
          ) : null}
        </form>
      </AdminModal>

      {/* -------------------------------------------------------------- edit */}
      <AdminModal
        open={Boolean(editTarget)}
        title={editTarget ? `Edit ${editTarget.name}` : 'Edit agent'}
        description="Email addresses and phone numbers must be unique across the platform."
        size="md"
        busy={editBusy}
        onClose={() => setEditTarget(null)}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setEditTarget(null)} disabled={editBusy}>
              Cancel
            </button>
            <button type="submit" form="edit-agent-form" className="btn-primary" disabled={editBusy}>
              {editBusy ? 'Saving…' : 'Save profile'}
            </button>
          </>
        }
      >
        <form id="edit-agent-form" className={styles.formGrid} onSubmit={handleEdit} noValidate>
          <TextField
            label="Full name"
            value={editForm.name}
            onChange={(value) => setEditForm((form) => ({ ...form, name: value }))}
            required
            maxLength={120}
            autoFocus
            disabled={editBusy}
          />
          <TextField
            label="Email"
            type="email"
            value={editForm.email}
            onChange={(value) => setEditForm((form) => ({ ...form, email: value }))}
            required
            maxLength={200}
            disabled={editBusy}
          />
          <TextField
            label="Phone"
            type="tel"
            value={editForm.phone}
            onChange={(value) => setEditForm((form) => ({ ...form, phone: value }))}
            maxLength={20}
            disabled={editBusy}
          />
          <TextField
            label="Job title"
            value={editForm.jobTitle}
            onChange={(value) => setEditForm((form) => ({ ...form, jobTitle: value }))}
            maxLength={120}
            disabled={editBusy}
          />
          {editError ? (
            <p className={`${styles.fieldError} ${styles.fieldFull}`} role="alert">
              {editError}
            </p>
          ) : null}
        </form>
      </AdminModal>

      {/* ---------------------------------------------------- activate/deactivate */}
      <AdminModal
        open={Boolean(confirmTarget)}
        title={
          confirmTarget?.action === 'deactivate'
            ? `Deactivate ${confirmTarget?.agent?.name}?`
            : `Reactivate ${confirmTarget?.agent?.name}?`
        }
        description={
          confirmTarget?.action === 'deactivate'
            ? 'Their open tickets are returned to the unassigned queue so another agent can pick them up. History and resolved tickets stay intact.'
            : 'They will be able to sign in again and receive new tickets.'
        }
        size="sm"
        busy={confirmBusy}
        onClose={() => setConfirmTarget(null)}
        footer={
          <>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setConfirmTarget(null)}
              disabled={confirmBusy}
            >
              Cancel
            </button>
            <button
              type="button"
              className={confirmTarget?.action === 'deactivate' ? 'btn-danger' : 'btn-primary'}
              onClick={handleConfirm}
              disabled={confirmBusy}
            >
              {confirmBusy
                ? 'Saving…'
                : confirmTarget?.action === 'deactivate'
                  ? 'Deactivate and return tickets'
                  : 'Reactivate agent'}
            </button>
          </>
        }
      >
        {confirmTarget ? (
          <div className={styles.cellStack}>
            <p className={styles.description}>
              <strong>{confirmTarget.agent.name}</strong> · {confirmTarget.agent.email}
            </p>
            <p className={styles.cardHint}>
              {confirmTarget.action === 'deactivate'
                ? `${agentWorkload(confirmTarget.agent).active} ticket${
                    agentWorkload(confirmTarget.agent).active === 1 ? '' : 's'
                  } currently open (open, in progress or waiting for the customer) will be unassigned.`
                : `Current workload: ${agentWorkload(confirmTarget.agent).active} open ticket${
                    agentWorkload(confirmTarget.agent).active === 1 ? '' : 's'
                  }.`}
            </p>
          </div>
        ) : null}
      </AdminModal>
    </div>
  );
}

function AgentRow({ agent, onEdit, onToggle }) {
  const counts = agentWorkload(agent);
  const active = agentIsActive(agent);
  const initials = String(agent.name || 'A')
    .split(/\s+/)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <article className={styles.card}>
      <div className={styles.cardHead}>
        <div className={styles.headerActions}>
          <span className={styles.avatar} aria-hidden="true">
            {initials || 'A'}
          </span>
          <div className={styles.cellStack}>
            <span className={styles.cellStrong}>{agent.name}</span>
            <span className={styles.cellMuted}>{agent.email}</span>
          </div>
        </div>
        <span className={`${styles.pill} ${active ? styles.pillActive : styles.pillInactive}`}>
          {active ? 'Active' : 'Deactivated'}
        </span>
      </div>

      <div className={styles.cellStack}>
        <span className={styles.cellMuted}>{agent.jobTitle || 'Customer care agent'}</span>
        <span className={styles.cellMuted}>
          {agent.phone || 'No phone'} · joined {formatDate(agent.createdAt)}
        </span>
      </div>

      <dl className={styles.metricGrid}>
        <Metric label="Active" value={counts.active} />
        <Metric label="Open" value={counts.open} />
        <Metric label="In progress" value={counts.inProgress} />
        <Metric label="Waiting" value={counts.waiting} />
        <Metric label="Resolved" value={counts.resolved} />
        <Metric label="Closed" value={counts.closed} />
        <Metric label="Overdue" value={counts.overdue} />
        <Metric
          label="Avg first response"
          value={counts.avgFirstResponseMinutes === null ? '—' : formatMinutes(counts.avgFirstResponseMinutes)}
        />
        <Metric
          label="Avg resolution"
          value={counts.avgResolutionMinutes === null ? '—' : formatMinutes(counts.avgResolutionMinutes)}
        />
      </dl>

      <div className={styles.rowActions} style={{ justifyContent: 'flex-start' }}>
        <button type="button" className="btn-secondary btn-small" onClick={onEdit}>
          Edit profile
        </button>
        <button
          type="button"
          className={`${active ? 'btn-danger' : 'btn-primary'} btn-small`}
          onClick={onToggle}
        >
          {active ? 'Deactivate' : 'Reactivate'}
        </button>
        <Link className="btn-secondary btn-small" to={`/admin/support/tickets?assigneeId=${agent.id}`}>
          View tickets
        </Link>
      </div>
    </article>
  );
}

function Metric({ label, value }) {
  return (
    <div className={styles.metricItem}>
      <dt className={styles.metricLabel}>{label}</dt>
      <dd className={styles.metricValue}>{formatNumber(value)}</dd>
    </div>
  );
}

function TextField({ label, value, onChange, type = 'text', required = false, hint, maxLength, disabled, autoFocus }) {
  const id = useId();
  const hintId = `${id}-hint`;
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>
        {label}
        {required ? (
          <span className={styles.required} aria-hidden="true">
            *
          </span>
        ) : null}
      </label>
      <input
        id={id}
        type={type}
        className={styles.input}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        required={required}
        aria-required={required || undefined}
        aria-describedby={hint ? hintId : undefined}
        maxLength={maxLength}
        disabled={disabled}
        autoFocus={autoFocus}
        autoComplete={type === 'password' ? 'new-password' : 'off'}
      />
      {hint ? (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      ) : null}
    </div>
  );
}

function normalizeAgents(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload?.agents)) return payload.agents;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}

function validateAgentForm(form, { requirePassword }) {
  if (form.name.trim().length < 2) return 'Enter the agent\u2019s full name (at least 2 characters).';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) return 'Enter a valid email address.';
  if (requirePassword && form.password.length < 6) return 'The password must be at least 6 characters.';
  if (form.password && form.password.length < 6) return 'The password must be at least 6 characters.';
  return '';
}
