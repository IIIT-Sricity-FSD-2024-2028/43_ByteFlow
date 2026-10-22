import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BackButton from '../../components/BackButton/BackButton';
import { useAuth } from '../../features/auth/useAuth';
import { showToast } from '../../components/feedback/Toast';
import {
  fetchPaymentProofBlob,
  fetchPaymentProofInbox,
  reviewPaymentProof,
} from '../../services/endpoints';
import styles from './SupervisorPaymentProofs.module.css';

/**
 * Supervisor review of farmer-submitted payment proofs (Feature 8).
 * The supervisor confirms or rejects the proof; confirmation marks the
 * subscription payment paid and notifies the farmer.
 */
export default function SupervisorPaymentProofs() {
  const navigate = useNavigate();
  useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [previews, setPreviews] = useState({});
  const [notes, setNotes] = useState({});
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchPaymentProofInbox();
      const rows = Array.isArray(data) ? data : data?.data || [];
      setItems(rows);
    } catch (err) {
      setError(err?.message || 'Could not load payment proofs');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  async function preview(item) {
    if (previews[item.id]) return;
    try {
      const blob = await fetchPaymentProofBlob(item.id);
      const url = URL.createObjectURL(blob);
      setPreviews((prev) => ({ ...prev, [item.id]: url }));
    } catch (err) {
      showToast(err?.message || 'Could not load the payment proof', 'error');
    }
  }

  async function review(item, action) {
    setBusyId(item.id);
    try {
      await reviewPaymentProof(item.id, action, notes[item.id] || '');
      showToast(action === 'confirm' ? 'Payment proof confirmed' : 'Payment proof rejected', 'success');
      await load();
    } catch (err) {
      showToast(err?.message || 'Review failed', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <BackButton onClick={() => navigate('/supervisor/dashboard')} />
        <div>
          <h1 className={styles.title}>Payment proofs</h1>
          <p className={styles.subtitle}>Confirm or reject subscription payment proofs from your farmers</p>
        </div>
      </header>

      {error && <div className={styles.error} role="alert">{error}</div>}
      {loading && <div className={styles.empty}>Loading payment proofs…</div>}
      {!loading && items.length === 0 && <div className={styles.empty}>No payment proofs are awaiting review.</div>}

      <div className={styles.grid}>
        {items.map((item) => (
          <article key={item.id} className={styles.card} data-testid="payment-proof-card">
            <div className={styles.cardHeader}>
              <strong>{item.farmerName}</strong>
              <span className={styles.amount}>₹{Number(item.amount || 0).toLocaleString('en-IN')}</span>
            </div>
            <div className={styles.meta}>
              <span>{item.planTitle || 'Subscription plan'}</span>
              <span>Ref: {item.transactionRef || '—'}</span>
              <span>{item.uploadedAt ? new Date(item.uploadedAt).toLocaleString() : ''}</span>
            </div>

            <div className={styles.previewRow}>
              {previews[item.id] ? (
                <img className={styles.preview} src={previews[item.id]} alt="Payment proof" data-testid="payment-proof-image" />
              ) : (
                <button type="button" className="btn-secondary btn-small" onClick={() => preview(item)}>
                  View proof image
                </button>
              )}
            </div>

            <input
              className={styles.notes}
              type="text"
              placeholder="Optional note for the farmer"
              value={notes[item.id] || ''}
              onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
              maxLength={500}
            />

            <div className={styles.actions}>
              <button
                type="button"
                className="btn-secondary"
                disabled={busyId === item.id}
                data-testid="payment-proof-reject"
                onClick={() => review(item, 'reject')}
              >
                Reject
              </button>
              <button
                type="button"
                className="btn-primary"
                disabled={busyId === item.id}
                data-testid="payment-proof-confirm"
                onClick={() => review(item, 'confirm')}
              >
                {busyId === item.id ? 'Saving…' : 'Confirm payment'}
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
