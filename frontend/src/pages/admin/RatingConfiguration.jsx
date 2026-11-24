import { useCallback, useEffect, useMemo, useState } from 'react';
import { ratingsApi } from '../../features/ratings/api';
import './RatingConfiguration.css';

const NUMERIC_FIELDS = [
  ['initialRating', 'Initial rating'],
  ['minRating', 'Minimum rating'],
  ['maxRating', 'Maximum rating'],
  ['warningThreshold', 'Warning threshold (below)'],
  ['severeThreshold', 'Severe / penalty threshold (below)'],
  ['supervisorPenaltyAmount', 'Supervisor penalty amount (₹)'],
  ['farmerPenaltyAmount', 'Farmer additional charge (₹)'],
  ['workerPenaltyAmount', 'Worker penalty amount (₹)'],
  ['recentWeight', 'Recent-evaluation weight (0–1)'],
];

const ROLES = ['Supervisor', 'Farmer', 'Worker'];

export default function RatingConfiguration() {
  const [tab, setTab] = useState('config');
  const [config, setConfig] = useState(null);
  const [draft, setDraft] = useState(null);
  const [parametersJson, setParametersJson] = useState('');
  const [status, setStatus] = useState('loading');
  const [message, setMessage] = useState(null);
  const [penalties, setPenalties] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const loadConfig = useCallback(async () => {
    setStatus('loading');
    try {
      const data = await ratingsApi.admin.config();
      setConfig(data);
      setDraft(data);
      setParametersJson(JSON.stringify(data.parameterDefinitions || {}, null, 2));
      setStatus('ready');
    } catch (error) {
      setStatus('error');
      setMessage({ type: 'error', text: error?.message || 'Could not load configuration' });
    }
  }, []);

  const loadPenalties = useCallback(async () => {
    try {
      setPenalties(await ratingsApi.admin.penalties());
    } catch (error) {
      setMessage({ type: 'error', text: error?.message || 'Could not load penalties' });
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    try {
      setTransactions(await ratingsApi.admin.transactions(200));
    } catch (error) {
      setMessage({ type: 'error', text: error?.message || 'Could not load audit trail' });
    }
  }, []);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (tab === 'penalties') loadPenalties();
    if (tab === 'audit') loadTransactions();
  }, [tab, loadPenalties, loadTransactions]);

  const dirty = useMemo(() => {
    if (!config || !draft) return false;
    return JSON.stringify(config) !== JSON.stringify(draft) || parametersJson !== JSON.stringify(config.parameterDefinitions || {}, null, 2);
  }, [config, draft, parametersJson]);

  function setField(key, value) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  function setTemplate(level, role, value) {
    setDraft((current) => ({
      ...current,
      notificationTemplates: {
        ...(current.notificationTemplates || {}),
        [level]: {
          ...((current.notificationTemplates || {})[level] || {}),
          [role]: value,
        },
      },
    }));
  }

  async function save() {
    setMessage(null);
    let parameterDefinitions;
    try {
      parameterDefinitions = JSON.parse(parametersJson || '{}');
    } catch {
      setMessage({ type: 'error', text: 'Evaluation parameters must be valid JSON.' });
      return;
    }
    const payload = {};
    NUMERIC_FIELDS.forEach(([key]) => {
      payload[key] = Number(draft[key]);
    });
    payload.penaltyEnabled = Boolean(draft.penaltyEnabled);
    payload.notificationTemplates = draft.notificationTemplates;
    payload.parameterDefinitions = parameterDefinitions;
    try {
      setStatus('saving');
      const updated = await ratingsApi.admin.updateConfig(payload);
      setConfig(updated);
      setDraft(updated);
      setParametersJson(JSON.stringify(updated.parameterDefinitions || {}, null, 2));
      setStatus('ready');
      setMessage({ type: 'success', text: 'Rating configuration saved.' });
    } catch (error) {
      setStatus('ready');
      setMessage({ type: 'error', text: error?.message || 'Could not save configuration' });
    }
  }

  async function reviewPenalty(penalty, patch) {
    try {
      const updated = await ratingsApi.admin.reviewPenalty(penalty.id, patch);
      setPenalties((rows) => rows.map((row) => (row.id === updated.id ? updated : row)));
      setMessage({ type: 'success', text: `Penalty #${penalty.id} updated.` });
    } catch (error) {
      setMessage({ type: 'error', text: error?.message || 'Could not update penalty' });
    }
  }

  return (
    <div className="rating-admin">
      <header className="rating-admin-header">
        <div>
          <h1>Rating &amp; Penalty Configuration</h1>
          <p>Thresholds, penalty amounts, evaluation parameters and the audit trail.</p>
        </div>
      </header>

      {message && <div className={`rating-admin-alert ${message.type}`}>{message.text}</div>}

      <nav className="rating-admin-tabs">
        {['config', 'penalties', 'audit'].map((key) => (
          <button
            key={key}
            type="button"
            className={tab === key ? 'active' : ''}
            onClick={() => setTab(key)}
          >
            {key === 'config' ? 'Configuration' : key === 'penalties' ? 'Penalties' : 'Audit trail'}
          </button>
        ))}
      </nav>

      {tab === 'config' && (
        <section className="rating-admin-card">
          {status === 'loading' && !draft && <div className="rating-admin-muted">Loading…</div>}
          {draft && (
            <>
              <div className="rating-admin-grid">
                {NUMERIC_FIELDS.map(([key, label]) => (
                  <label key={key} className="rating-admin-field">
                    <span>{label}</span>
                    <input
                      type="number"
                      step="any"
                      value={draft[key] ?? ''}
                      onChange={(event) => setField(key, event.target.value)}
                    />
                  </label>
                ))}
                <label className="rating-admin-field checkbox">
                  <span>Penalties enabled</span>
                  <input
                    type="checkbox"
                    checked={Boolean(draft.penaltyEnabled)}
                    onChange={(event) => setField('penaltyEnabled', event.target.checked)}
                  />
                </label>
              </div>

              <h2 className="rating-admin-subhead">Notification templates</h2>
              <p className="rating-admin-muted">
                Use <code>{'{{threshold}}'}</code> and <code>{'{{amount}}'}</code> placeholders.
              </p>
              {['warning', 'severe'].map((level) => (
                <div key={level} className="rating-admin-templates">
                  <h3>{level === 'warning' ? 'Warning (below threshold)' : 'Severe / penalty'}</h3>
                  {ROLES.map((role) => (
                    <label key={role} className="rating-admin-field">
                      <span>{role}</span>
                      <textarea
                        rows="2"
                        value={draft?.notificationTemplates?.[level]?.[role] || ''}
                        onChange={(event) => setTemplate(level, role, event.target.value)}
                      />
                    </label>
                  ))}
                </div>
              ))}

              <h2 className="rating-admin-subhead">Evaluation parameters (advanced JSON)</h2>
              <p className="rating-admin-muted">
                Keys are stable; you can adjust labels and weights. Each type must keep its ten keys.
              </p>
              <textarea
                className="rating-admin-json"
                rows="12"
                value={parametersJson}
                onChange={(event) => setParametersJson(event.target.value)}
              />

              <div className="rating-admin-actions">
                <button type="button" className="rating-admin-save" disabled={!dirty} onClick={save}>
                  {status === 'saving' ? 'Saving…' : 'Save configuration'}
                </button>
                <button
                  type="button"
                  className="rating-admin-reload"
                  onClick={() => {
                    setDraft(config);
                    setParametersJson(JSON.stringify(config.parameterDefinitions || {}, null, 2));
                  }}
                  disabled={!dirty}
                >
                  Revert
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {tab === 'penalties' && (
        <section className="rating-admin-card">
          {penalties.length === 0 ? (
            <div className="rating-admin-muted">No penalties recorded.</div>
          ) : (
            <div className="rating-admin-table-wrap">
              <table className="rating-admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>User</th>
                    <th>Amount</th>
                    <th>Rating</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th>Reason</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {penalties.map((penalty) => (
                    <tr key={penalty.id}>
                      <td>#{penalty.id}</td>
                      <td>#{penalty.userId}</td>
                      <td>₹{Number(penalty.amount).toLocaleString('en-IN')}</td>
                      <td>{Number(penalty.ratingAtPenalty).toFixed(0)}</td>
                      <td>{penalty.status}</td>
                      <td>{penalty.paymentStatus}</td>
                      <td className="reason">{penalty.reason}</td>
                      <td>
                        <div className="rating-admin-row-actions">
                          <button
                            type="button"
                            onClick={() => reviewPenalty(penalty, { status: 'resolved', note: 'Resolved by admin' })}
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewPenalty(penalty, { status: 'waived', paymentStatus: 'waived', note: 'Waived by admin' })}
                          >
                            Waive
                          </button>
                          <button
                            type="button"
                            onClick={() => reviewPenalty(penalty, { paymentStatus: 'paid', note: 'Marked paid' })}
                          >
                            Mark paid
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {tab === 'audit' && (
        <section className="rating-admin-card">
          {transactions.length === 0 ? (
            <div className="rating-admin-muted">No rating transactions yet.</div>
          ) : (
            <div className="rating-admin-table-wrap">
              <table className="rating-admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>User</th>
                    <th>Previous</th>
                    <th>Change</th>
                    <th>New</th>
                    <th>Reason</th>
                    <th>Evaluation</th>
                    <th>When</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((txn) => (
                    <tr key={txn.id}>
                      <td>#{txn.id}</td>
                      <td>#{txn.userId}</td>
                      <td>{Number(txn.previousRating).toFixed(2)}</td>
                      <td className={txn.ratingChange >= 0 ? 'up' : 'down'}>
                        {txn.ratingChange >= 0 ? '+' : ''}
                        {Number(txn.ratingChange).toFixed(2)}
                      </td>
                      <td>{Number(txn.newRating).toFixed(2)}</td>
                      <td>{txn.reason}</td>
                      <td>{txn.evaluationId ? `#${txn.evaluationId}` : '—'}</td>
                      <td>{txn.createdAt ? new Date(txn.createdAt).toLocaleString() : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
