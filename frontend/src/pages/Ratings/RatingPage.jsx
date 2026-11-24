import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { getSession } from '../../services/storage';
import { ratingsApi } from '../../features/ratings/api';
import RatingBadge from '../../features/ratings/RatingBadge';
import './RatingPage.css';

const TYPES = {
  farmer_to_supervisor: {
    title: 'Rate your supervisor',
    subject: 'supervisor',
    role: 'Farmer',
  },
  supervisor_to_farmer: {
    title: 'Rate the farmer',
    subject: 'farmer',
    role: 'Supervisor',
  },
  farmer_to_worker: {
    title: 'Rate your worker',
    subject: 'worker',
    role: 'Farmer',
  },
  worker_to_farmer: {
    title: 'Rate your farmer',
    subject: 'farmer',
    role: 'Worker',
  },
};

function inferType(role, inspection, task) {
  if (inspection) {
    return role === 'Supervisor' ? 'supervisor_to_farmer' : 'farmer_to_supervisor';
  }
  if (task) {
    return role === 'Worker' ? 'worker_to_farmer' : 'farmer_to_worker';
  }
  return '';
}

export default function RatingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const role = String(getSession()?.role || '');

  const inspectionId = params.get('inspection');
  const taskId = params.get('task');
  const workerId = params.get('worker');
  const explicitType = params.get('type') || '';

  const evaluationType = explicitType || inferType(role, inspectionId, taskId);
  const meta = TYPES[evaluationType];

  const [config, setConfig] = useState(null);
  const [scores, setScores] = useState({});
  const [status, setStatus] = useState('idle');
  const [message, setMessage] = useState(null);
  const [history, setHistory] = useState(null);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    ratingsApi.config().then(setConfig).catch(() => setConfig(null));
    ratingsApi.history().then(setHistory).catch(() => setHistory(null));
  }, []);

  const definitions = useMemo(
    () => config?.parameterDefinitions?.[evaluationType] || [],
    [config, evaluationType],
  );

  useEffect(() => {
    if (!definitions.length) return;
    setScores((current) => {
      const next = { ...current };
      definitions.forEach((definition) => {
        if (next[definition.key] === undefined) next[definition.key] = 8;
      });
      return next;
    });
  }, [definitions]);

  const average = useMemo(() => {
    if (!definitions.length) return 0;
    const total = definitions.reduce(
      (sum, definition) => sum + Number(scores[definition.key] || 0),
      0,
    );
    return Math.round((total / definitions.length) * 100) / 100;
  }, [definitions, scores]);

  async function submit(event) {
    event.preventDefault();
    if (!meta || !definitions.length) return;
    setStatus('saving');
    setMessage(null);
    try {
      const payload = {
        evaluationType,
        scores: definitions.reduce((acc, definition) => {
          acc[definition.key] = Number(scores[definition.key]);
          return acc;
        }, {}),
        ...(inspectionId ? { inspectionId: Number(inspectionId) } : {}),
        ...(taskId ? { taskId: Number(taskId) } : {}),
        ...(workerId ? { evaluatedUserId: Number(workerId) } : {}),
      };
      await ratingsApi.submit(payload);
      setSubmitted(true);
      setStatus('done');
      setMessage({
        type: 'success',
        text: `Thank you — your evaluation of the ${meta.subject} was submitted.`,
      });
      ratingsApi.history().then(setHistory).catch(() => {});
    } catch (error) {
      setStatus('idle');
      setMessage({ type: 'error', text: error?.message || 'Could not submit the evaluation.' });
    }
  }

  const hasTarget = Boolean(inspectionId || taskId);

  return (
    <div className="rating-page">
      <header className="rating-page-header">
        <div>
          <h1>{meta ? meta.title : 'Ratings'}</h1>
          <p>
            Score each area from 1 (very poor) to 10 (excellent). Your evaluation updates the
            other person&apos;s rating through the central rating engine.
          </p>
        </div>
        <RatingBadge />
      </header>

      {message && (
        <div className={`rating-alert ${message.type}`} role="status">
          {message.text}
        </div>
      )}

      {!meta || !hasTarget ? (
        <div className="rating-empty">
          <h2>Open a rating request</h2>
          <p>
            Use the “Rate your …” link in your notifications to evaluate a completed inspection or
            task. You can only evaluate work that has been completed.
          </p>
          <button type="button" className="rating-secondary" onClick={() => navigate(-1)}>
            Go back
          </button>
        </div>
      ) : submitted ? (
        <div className="rating-empty">
          <h2>Evaluation submitted</h2>
          <p>Your score has been recorded and the other party&apos;s rating was updated.</p>
          <div className="rating-empty-actions">
            <button type="button" className="rating-secondary" onClick={() => navigate(-1)}>
              Back
            </button>
            <button
              type="button"
              className="rating-primary"
              onClick={() => navigate(`/${role.toLowerCase()}/ratings`)}
            >
              Rate another
            </button>
          </div>
        </div>
      ) : (
        <form className="rating-form" onSubmit={submit}>
          <div className="rating-summary">
            <span>
              {definitions.length} evaluation parameters · 1–10 each
            </span>
            <span className="rating-average">Average: {average.toFixed(2)} / 10</span>
          </div>

          <div className="rating-rows">
            {definitions.map((definition) => (
              <label key={definition.key} className="rating-row">
                <span className="rating-label">{definition.label}</span>
                <input
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  value={scores[definition.key] ?? 8}
                  onChange={(event) =>
                    setScores((current) => ({
                      ...current,
                      [definition.key]: Number(event.target.value),
                    }))
                  }
                />
                <span className="rating-value">{scores[definition.key] ?? 8}</span>
              </label>
            ))}
          </div>

          <button type="submit" className="rating-primary" disabled={status === 'saving'}>
            {status === 'saving' ? 'Submitting…' : 'Submit evaluation'}
          </button>
        </form>
      )}

      {history && (
        <section className="rating-history">
          <div className="rating-history-block">
            <h2>Recent rating changes</h2>
            {(history.transactions || []).length === 0 ? (
              <p className="rating-muted">No rating changes yet.</p>
            ) : (
              <ul>
                {history.transactions.slice(0, 10).map((txn) => (
                  <li key={txn.id}>
                    <span className={`rating-delta ${txn.ratingChange >= 0 ? 'up' : 'down'}`}>
                      {txn.ratingChange >= 0 ? '+' : ''}
                      {Number(txn.ratingChange).toFixed(2)}
                    </span>
                    <span className="rating-muted">
                      {Number(txn.previousRating).toFixed(0)} → {Number(txn.newRating).toFixed(0)}
                      {txn.reason ? ` · ${txn.reason}` : ''}
                    </span>
                    <span className="rating-date">
                      {txn.createdAt ? new Date(txn.createdAt).toLocaleDateString() : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rating-history-block">
            <h2>Evaluations received</h2>
            {(history.evaluations || []).length === 0 ? (
              <p className="rating-muted">No evaluations received yet.</p>
            ) : (
              <ul>
                {history.evaluations.slice(0, 10).map((evaluation) => (
                  <li key={evaluation.id}>
                    <span className="rating-muted">
                      {String(evaluation.evaluationType || '').replaceAll('_', ' ')}
                    </span>
                    <span className="rating-value">
                      {Number(evaluation.averageScore || 0).toFixed(2)} / 10
                    </span>
                    <span className="rating-date">
                      {evaluation.createdAt
                        ? new Date(evaluation.createdAt).toLocaleDateString()
                        : ''}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
