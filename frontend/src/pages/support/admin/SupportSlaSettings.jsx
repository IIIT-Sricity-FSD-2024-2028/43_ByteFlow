import { useEffect, useMemo, useState } from 'react';
import { apiClient as api } from '../../../services/apiClient';
import useSupportQuery from '../components/useSupportQuery';
import EmptyState from '../components/EmptyState';
import { PRIORITY_META, normalizeList } from '../components/formatters';
import AdminTabs from './AdminTabs';
import AdminBanner from './AdminBanner';
import {
  ORG_TIMEZONES,
  WEEKDAYS,
  errorMessage,
  formatMinutes,
  parseBusinessDays,
  serializeBusinessDays,
  toTimeInput,
} from './adminHelpers';
import styles from './adminSupport.module.css';

const PRIORITIES = ['URGENT', 'HIGH', 'MEDIUM', 'LOW'];

/**
 * SupportSlaSettings — GET /admin/support/sla + PUT /admin/support/sla/:priority
 * and PATCH /admin/support/settings.
 *
 * Both forms are seeded from the API response and re-seeded after every save,
 * so what the page shows is what the server stored (never a local guess).
 */
export default function SupportSlaSettings() {
  const slaQuery = useSupportQuery(() => api.getSupportSla(), []);
  const [banner, setBanner] = useState(null);
  const [policyDrafts, setPolicyDrafts] = useState({});
  const [policyError, setPolicyError] = useState({});
  const [savingPriority, setSavingPriority] = useState(null);
  const [settingsDraft, setSettingsDraft] = useState(null);
  const [settingsError, setSettingsError] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);

  const policies = normalizeList(slaQuery.data?.policies, ['policies']);
  const settings = slaQuery.data?.settings || null;

  useEffect(() => {
    if (!slaQuery.data) return;
    const rows = normalizeList(slaQuery.data.policies, ['policies']);
    const nextPolicies = {};
    rows.forEach((policy) => {
      nextPolicies[policy.priority] = {
        firstResponseMinutes: String(policy.firstResponseMinutes ?? ''),
        resolutionMinutes: String(policy.resolutionMinutes ?? ''),
        useBusinessHours: Boolean(policy.useBusinessHours),
      };
    });
    setPolicyDrafts(nextPolicies);

    const raw = slaQuery.data.settings;
    if (raw) {
      setSettingsDraft({
        timezone: raw.timezone || 'Asia/Kolkata',
        businessDayStart: toTimeInput(raw.businessDayStart),
        businessDayEnd: toTimeInput(raw.businessDayEnd),
        businessDays: parseBusinessDays(raw.businessDays),
        reopenWindowDays: String(raw.reopenWindowDays ?? 7),
        maxCustomerUrgentOpen: String(raw.maxCustomerUrgentOpen ?? 1),
        slaWarningMinutes: String(raw.slaWarningMinutes ?? 30),
        internalNotesSharedWithAgents: raw.internalNotesSharedWithAgents !== false,
      });
    }
  }, [slaQuery.data]);

  const firstLoad = slaQuery.loading && !slaQuery.data;
  const failed = Boolean(slaQuery.error) && !slaQuery.data;

  const businessSummary = useMemo(() => {
    if (!settings) return '';
    const start = toTimeInput(settings.businessDayStart);
    const end = toTimeInput(settings.businessDayEnd);
    const days = parseBusinessDays(settings.businessDays)
      .map((day) => WEEKDAYS.find((weekday) => weekday.value === day)?.short)
      .filter(Boolean);
    return `${days.join(', ') || 'No business days'} · ${start || '—'}–${end || '—'} ${settings.timezone || ''}`.trim();
  }, [settings]);

  function updateDraft(priority, patch) {
    setPolicyDrafts((current) => ({ ...current, [priority]: { ...current[priority], ...patch } }));
    setPolicyError((current) => ({ ...current, [priority]: '' }));
  }

  async function savePolicy(priority) {
    const draft = policyDrafts[priority];
    if (!draft || savingPriority) return;
    const firstResponse = Number(draft.firstResponseMinutes);
    const resolution = Number(draft.resolutionMinutes);
    if (!Number.isInteger(firstResponse) || firstResponse < 1) {
      setPolicyError((current) => ({ ...current, [priority]: 'First response must be a whole number of minutes (1 or more).' }));
      return;
    }
    if (!Number.isInteger(resolution) || resolution < 1) {
      setPolicyError((current) => ({ ...current, [priority]: 'Resolution must be a whole number of minutes (1 or more).' }));
      return;
    }
    if (resolution < firstResponse) {
      setPolicyError((current) => ({ ...current, [priority]: 'Resolution cannot be shorter than the first-response target.' }));
      return;
    }

    setSavingPriority(priority);
    try {
      const saved = await api.updateSupportSlaPolicy(priority, {
        firstResponseMinutes: firstResponse,
        resolutionMinutes: resolution,
        useBusinessHours: Boolean(draft.useBusinessHours),
      });
      await slaQuery.reload({ silent: true });
      setBanner({
        tone: 'success',
        title: `${PRIORITY_META[priority]?.label || priority} policy saved`,
        text: saved
          ? `The server now stores ${formatMinutes(saved.firstResponseMinutes)} first response and ${formatMinutes(saved.resolutionMinutes)} resolution${
              saved.useBusinessHours ? ' in business hours' : ' in calendar time'
            }.`
          : 'The server accepted the new policy.',
      });
    } catch (error) {
      setPolicyError((current) => ({ ...current, [priority]: errorMessage(error, 'The policy could not be saved.') }));
    } finally {
      setSavingPriority(null);
    }
  }

  function updateSettings(patch) {
    setSettingsDraft((current) => ({ ...(current || {}), ...patch }));
    setSettingsError('');
  }

  function toggleDay(day, checked) {
    const current = settingsDraft?.businessDays || [];
    const next = checked ? [...current, day] : current.filter((value) => value !== day);
    updateSettings({ businessDays: next.sort((a, b) => a - b) });
  }

  async function saveSettings(event) {
    event.preventDefault();
    if (!settingsDraft || savingSettings) return;
    const days = serializeBusinessDays(settingsDraft.businessDays);
    if (!days) {
      setSettingsError('Select at least one business day.');
      return;
    }
    if (!settingsDraft.timezone.trim()) {
      setSettingsError('Enter the support timezone (an IANA name such as Asia/Kolkata).');
      return;
    }
    if (!settingsDraft.businessDayStart || !settingsDraft.businessDayEnd) {
      setSettingsError('Set both the business day start and end time.');
      return;
    }
    if (settingsDraft.businessDayStart >= settingsDraft.businessDayEnd) {
      setSettingsError('The business day must end after it starts.');
      return;
    }
    const reopenWindowDays = Number(settingsDraft.reopenWindowDays);
    const maxCustomerUrgentOpen = Number(settingsDraft.maxCustomerUrgentOpen);
    const slaWarningMinutes = Number(settingsDraft.slaWarningMinutes);
    if (!Number.isInteger(reopenWindowDays) || reopenWindowDays < 0) {
      setSettingsError('The reopen window must be 0 or more days.');
      return;
    }
    if (!Number.isInteger(maxCustomerUrgentOpen) || maxCustomerUrgentOpen < 1) {
      setSettingsError('The urgent cap must be at least 1 open ticket.');
      return;
    }
    if (!Number.isInteger(slaWarningMinutes) || slaWarningMinutes < 0) {
      setSettingsError('The SLA warning must be 0 or more minutes.');
      return;
    }

    setSavingSettings(true);
    try {
      const saved = await api.updateSupportSettings({
        timezone: settingsDraft.timezone.trim(),
        businessDayStart: settingsDraft.businessDayStart,
        businessDayEnd: settingsDraft.businessDayEnd,
        businessDays: days,
        reopenWindowDays,
        maxCustomerUrgentOpen,
        slaWarningMinutes,
        internalNotesSharedWithAgents: Boolean(settingsDraft.internalNotesSharedWithAgents),
      });
      await slaQuery.reload({ silent: true });
      setBanner({
        tone: 'success',
        title: 'Support settings saved',
        text: saved
          ? `The server now reports ${saved.timezone}, ${toTimeInput(saved.businessDayStart)}–${toTimeInput(
              saved.businessDayEnd,
            )}, reopen window ${saved.reopenWindowDays} days, urgent cap ${saved.maxCustomerUrgentOpen}, warning ${saved.slaWarningMinutes} min.`
          : 'The server accepted the new settings.',
      });
    } catch (error) {
      setSettingsError(errorMessage(error, 'The settings could not be saved.'));
    } finally {
      setSavingSettings(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerText}>
          <span className={styles.eyebrow}>Support management</span>
          <h1 className={styles.title}>SLA &amp; support settings</h1>
          <p className={styles.subtitle}>
            Response and resolution targets per priority, plus the business-hours calendar the backend uses to compute
            due dates. Every save is re-read from the server before it is reported here.
          </p>
        </div>
        <div className={styles.headerActions}>
          <button
            type="button"
            className="btn-secondary btn-small"
            onClick={() => slaQuery.reload()}
            disabled={slaQuery.loading}
          >
            {slaQuery.loading ? 'Refreshing…' : 'Reload from server'}
          </button>
        </div>
      </header>

      <AdminTabs />

      {banner ? (
        <AdminBanner tone={banner.tone} title={banner.title} onDismiss={() => setBanner(null)}>
          {banner.text}
        </AdminBanner>
      ) : null}

      {slaQuery.error ? (
        <AdminBanner
          tone={slaQuery.data ? 'warning' : 'error'}
          title={slaQuery.data ? 'Reload failed — showing the last known values.' : 'SLA settings could not be loaded.'}
          actions={
            <button type="button" className="btn-secondary btn-small" onClick={() => slaQuery.reload()}>
              Retry
            </button>
          }
        >
          {slaQuery.error}
        </AdminBanner>
      ) : null}

      {failed ? (
        <EmptyState
          tone="error"
          title="SLA settings unavailable"
          description={slaQuery.error}
          actionLabel="Retry"
          onAction={() => slaQuery.reload()}
        />
      ) : firstLoad || !settingsDraft ? (
        <div className={styles.state} role="status" aria-live="polite">
          <span className={styles.spinner} aria-hidden="true" />
          Loading SLA policies…
        </div>
      ) : (
        <>
          <section className={styles.card} aria-labelledby="sla-business-title">
            <div className={styles.cardHead}>
              <h2 id="sla-business-title" className={styles.cardTitle}>
                Business calendar
              </h2>
              <span className={`${styles.pill} ${styles.pillInfo}`}>{businessSummary}</span>
            </div>
            <p className={styles.cardHint}>
              Policies marked “business hours” only count minutes inside this window; the rest use calendar time.
              Change the calendar in the global settings form below.
            </p>
          </section>

          <section aria-labelledby="sla-policies-title">
            <div className={`${styles.cardHead} ${styles.cardHeadSpaced}`}>
              <h2 id="sla-policies-title" className={styles.cardTitle}>
                Priority policies
              </h2>
              <span className={styles.cardHint}>
                {policies.length} of {PRIORITIES.length} priorities configured
              </span>
            </div>

            <div className={styles.sectionGrid}>
              {PRIORITIES.map((priority) => {
                const policy = policies.find((row) => row.priority === priority);
                const draft = policyDrafts[priority] || {
                  firstResponseMinutes: '',
                  resolutionMinutes: '',
                  useBusinessHours: false,
                };
                const meta = PRIORITY_META[priority];
                return (
                  <form
                    key={priority}
                    className={styles.card}
                    onSubmit={(event) => {
                      event.preventDefault();
                      savePolicy(priority);
                    }}
                    aria-labelledby={`sla-${priority}-title`}
                  >
                    <div className={styles.cardHead}>
                      <h3 id={`sla-${priority}-title`} className={styles.cardTitle}>
                        {meta?.label || priority}
                      </h3>
                      <span className={`${styles.pill} ${styles.pillNeutral}`}>
                        {policy ? `ID ${policy.id}` : 'Not configured'}
                      </span>
                    </div>

                    <div className={styles.formGrid}>
                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`sla-${priority}-first`}>
                          First response (minutes)
                        </label>
                        <input
                          id={`sla-${priority}-first`}
                          type="number"
                          className={styles.input}
                          min={1}
                          step={1}
                          value={draft.firstResponseMinutes}
                          onChange={(event) => updateDraft(priority, { firstResponseMinutes: event.target.value })}
                          disabled={!policy || savingPriority === priority}
                          aria-describedby={`sla-${priority}-first-hint`}
                        />
                        <span id={`sla-${priority}-first-hint`} className={styles.hint}>
                          ≈ {formatMinutes(draft.firstResponseMinutes)}
                        </span>
                      </div>

                      <div className={styles.field}>
                        <label className={styles.label} htmlFor={`sla-${priority}-resolution`}>
                          Resolution (minutes)
                        </label>
                        <input
                          id={`sla-${priority}-resolution`}
                          type="number"
                          className={styles.input}
                          min={1}
                          step={1}
                          value={draft.resolutionMinutes}
                          onChange={(event) => updateDraft(priority, { resolutionMinutes: event.target.value })}
                          disabled={!policy || savingPriority === priority}
                          aria-describedby={`sla-${priority}-resolution-hint`}
                        />
                        <span id={`sla-${priority}-resolution-hint`} className={styles.hint}>
                          ≈ {formatMinutes(draft.resolutionMinutes)}
                        </span>
                      </div>

                      <div className={`${styles.field} ${styles.fieldFull}`}>
                        <label className={styles.checkRow} htmlFor={`sla-${priority}-business`}>
                          <input
                            id={`sla-${priority}-business`}
                            type="checkbox"
                            checked={Boolean(draft.useBusinessHours)}
                            onChange={(event) => updateDraft(priority, { useBusinessHours: event.target.checked })}
                            disabled={!policy || savingPriority === priority}
                          />
                          Count only business hours
                        </label>
                        <span className={styles.hint}>
                          {draft.useBusinessHours
                            ? 'Due dates pause outside the business calendar.'
                            : 'Due dates run continuously, including nights and weekends.'}
                        </span>
                      </div>
                    </div>

                    {policyError[priority] ? (
                      <p className={styles.fieldError} role="alert">
                        {policyError[priority]}
                      </p>
                    ) : null}

                    <div className={styles.formActions}>
                      <button type="submit" className="btn-primary btn-small" disabled={!policy || savingPriority === priority}>
                        {savingPriority === priority ? 'Saving…' : `Save ${meta?.label || priority} policy`}
                      </button>
                      <button
                        type="button"
                        className="btn-secondary btn-small"
                        onClick={() => {
                          setPolicyDrafts((current) => ({
                            ...current,
                            [priority]: {
                              firstResponseMinutes: String(policy?.firstResponseMinutes ?? ''),
                              resolutionMinutes: String(policy?.resolutionMinutes ?? ''),
                              useBusinessHours: Boolean(policy?.useBusinessHours),
                            },
                          }));
                          setPolicyError((current) => ({ ...current, [priority]: '' }));
                        }}
                        disabled={!policy || savingPriority === priority}
                      >
                        Reset
                      </button>
                      <span className={styles.kbdHint}>
                        Server: {formatMinutes(policy?.firstResponseMinutes)} / {formatMinutes(policy?.resolutionMinutes)}
                      </span>
                    </div>
                  </form>
                );
              })}
            </div>
          </section>

          <form className={styles.card} onSubmit={saveSettings} aria-labelledby="global-settings-title">
            <div className={styles.cardHead}>
              <h2 id="global-settings-title" className={styles.cardTitle}>
                Global support settings
              </h2>
              <span className={styles.cardHint}>Applies to every priority and to customer self-service rules.</span>
            </div>

            <div className={styles.formGrid}>
              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-timezone">
                  Timezone
                </label>
                <input
                  id="settings-timezone"
                  className={styles.input}
                  list="support-timezones"
                  value={settingsDraft.timezone}
                  onChange={(event) => updateSettings({ timezone: event.target.value })}
                  maxLength={64}
                  disabled={savingSettings}
                />
                <datalist id="support-timezones">
                  {ORG_TIMEZONES.map((zone) => (
                    <option key={zone} value={zone} />
                  ))}
                </datalist>
                <span className={styles.hint}>IANA name — used for business-hour arithmetic and due dates.</span>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-start">
                  Business day starts
                </label>
                <input
                  id="settings-start"
                  type="time"
                  className={styles.input}
                  value={settingsDraft.businessDayStart}
                  onChange={(event) => updateSettings({ businessDayStart: event.target.value })}
                  disabled={savingSettings}
                />
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-end">
                  Business day ends
                </label>
                <input
                  id="settings-end"
                  type="time"
                  className={styles.input}
                  value={settingsDraft.businessDayEnd}
                  onChange={(event) => updateSettings({ businessDayEnd: event.target.value })}
                  disabled={savingSettings}
                />
              </div>

              <div className={`${styles.field} ${styles.fieldFull}`}>
                <span className={styles.label} id="settings-days-label">
                  Business days
                </span>
                <div className={styles.headerActions} role="group" aria-labelledby="settings-days-label">
                  {WEEKDAYS.map((day) => {
                    const checked = (settingsDraft.businessDays || []).includes(day.value);
                    return (
                      <label
                        key={day.value}
                        className={`${styles.checkRow} ${styles.pill} ${checked ? styles.pillInfo : styles.pillNeutral}`}
                        htmlFor={`settings-day-${day.value}`}
                      >
                        <input
                          id={`settings-day-${day.value}`}
                          type="checkbox"
                          checked={checked}
                          onChange={(event) => toggleDay(day.value, event.target.checked)}
                          disabled={savingSettings}
                        />
                        {day.short}
                        <span className={styles.srOnly}>{day.label}</span>
                      </label>
                    );
                  })}
                </div>
                <span className={styles.hint}>
                  Stored as ISO weekday numbers (Mon = 1): {serializeBusinessDays(settingsDraft.businessDays) || 'none'}
                </span>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-reopen">
                  Customer reopen window (days)
                </label>
                <input
                  id="settings-reopen"
                  type="number"
                  className={styles.input}
                  min={0}
                  step={1}
                  value={settingsDraft.reopenWindowDays}
                  onChange={(event) => updateSettings({ reopenWindowDays: event.target.value })}
                  disabled={savingSettings}
                />
                <span className={styles.hint}>How long after resolution a customer may reopen a ticket.</span>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-urgent">
                  Max open urgent tickets per customer
                </label>
                <input
                  id="settings-urgent"
                  type="number"
                  className={styles.input}
                  min={1}
                  step={1}
                  value={settingsDraft.maxCustomerUrgentOpen}
                  onChange={(event) => updateSettings({ maxCustomerUrgentOpen: event.target.value })}
                  disabled={savingSettings}
                />
                <span className={styles.hint}>Extra urgent tickets are downgraded to High automatically.</span>
              </div>

              <div className={styles.field}>
                <label className={styles.label} htmlFor="settings-warning">
                  SLA warning lead time (minutes)
                </label>
                <input
                  id="settings-warning"
                  type="number"
                  className={styles.input}
                  min={0}
                  step={1}
                  value={settingsDraft.slaWarningMinutes}
                  onChange={(event) => updateSettings({ slaWarningMinutes: event.target.value })}
                  disabled={savingSettings}
                />
                <span className={styles.hint}>The sweeper warns the assignee this long before a due time.</span>
              </div>

              <div className={`${styles.field} ${styles.fieldFull}`}>
                <label className={styles.checkRow} htmlFor="settings-notes">
                  <input
                    id="settings-notes"
                    type="checkbox"
                    checked={Boolean(settingsDraft.internalNotesSharedWithAgents)}
                    onChange={(event) =>
                      updateSettings({ internalNotesSharedWithAgents: event.target.checked })
                    }
                    disabled={savingSettings}
                  />
                  Let every agent read internal notes on the tickets they can see
                </label>
              </div>
            </div>

            {settingsError ? (
              <p className={styles.fieldError} role="alert">
                {settingsError}
              </p>
            ) : null}

            <div className={styles.formActions}>
              <button type="submit" className="btn-primary" disabled={savingSettings}>
                {savingSettings ? 'Saving…' : 'Save global settings'}
              </button>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  if (!settings) return;
                  setSettingsDraft({
                    timezone: settings.timezone,
                    businessDayStart: toTimeInput(settings.businessDayStart),
                    businessDayEnd: toTimeInput(settings.businessDayEnd),
                    businessDays: parseBusinessDays(settings.businessDays),
                    reopenWindowDays: String(settings.reopenWindowDays ?? 7),
                    maxCustomerUrgentOpen: String(settings.maxCustomerUrgentOpen ?? 1),
                    slaWarningMinutes: String(settings.slaWarningMinutes ?? 30),
                    internalNotesSharedWithAgents: settings.internalNotesSharedWithAgents !== false,
                  });
                  setSettingsError('');
                }}
                disabled={savingSettings}
              >
                Revert to server values
              </button>
              <span className={styles.kbdHint}>
                Last saved {settings?.updatedAt ? new Date(settings.updatedAt).toLocaleString() : '—'}
              </span>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
