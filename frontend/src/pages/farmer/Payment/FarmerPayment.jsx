/**
 * FarmerPayment — React port of frontend_V0/farmer-payment/.
 * Flow: fetch allocation + payment status -> show demo QR + amount ->
 * farmer confirms the simulated payment -> backend marks it Paid -> features unlock.
 */
import { useCallback, useEffect, useState } from 'react';
import * as api from '../../../services/endpoints';
import supervisionStyles from '../../MySupervisionPlans/MySupervisionPlans.module.css';
import styles from './FarmerPayment.module.css';

const s = supervisionStyles;

function showToast(message, type) {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(message, type);
  }
}

export default function FarmerPayment({ onNavigate }) {
  const [phase, setPhase] = useState('loading'); // loading | no-allocation | paid | unpaid | error
  const [payment, setPayment] = useState(null);
  const [error, setError] = useState(null);
  const [confirming, setConfirming] = useState(false);

  const loadPayment = useCallback(async () => {
    setPhase('loading');
    setError(null);
    try {
      const status = await api.getPaymentStatus();
      if (!status || !status.allocationAccepted) {
        setPhase('no-allocation');
        return;
      }
      if (status.paymentStatus === 'paid') {
        setPayment(status);
        setPhase('paid');
        return;
      }
      const pending = await api.initiatePayment();
      setPayment(pending || status);
      setPhase('unpaid');
    } catch (err) {
      console.error('Failed to load payment:', err);
      setError(err.message || 'Please try again.');
      setPhase('error');
    }
  }, []);

  useEffect(() => {
    loadPayment();
  }, [loadPayment]);

  async function handleConfirm() {
    if (!payment?.id) return;
    setConfirming(true);
    try {
      await api.confirmPayment(payment.id);
      showToast('Payment confirmed! Farm features unlocked.');
      setTimeout(() => {
        if (onNavigate) onNavigate('dashboard');
        else window.location.assign('/farmer/dashboard?paid=1');
      }, 900);
    } catch (err) {
      console.error('Failed to confirm payment:', err);
      showToast(err.message || 'Failed to confirm payment.', 'error');
      setConfirming(false);
    }
  }

  function goFindSupervisor() {
    if (onNavigate) onNavigate('find-supervisor');
    else window.location.assign('/farmer/supervisors');
  }

  function goDashboard() {
    if (onNavigate) onNavigate('dashboard');
    else window.location.assign('/farmer/dashboard');
  }

  return (
    <div className={s.page}>
      <div className={s.registerContainer}>
        <button type="button" className={s.backLink} onClick={goDashboard}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Dashboard
        </button>

        <div className={`${s.registerCard} ${s.supervisionCard}`}>
          <div className={s.cardHeader}>
            <div className={s.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={s.cardTitle}>Complete Payment</h1>
            <p className={s.cardSubtitle}>Scan the FarmOps demo QR and confirm the simulated payment to unlock full farm access</p>
          </div>

          <div className={s.cardContent} id="paymentContent">
            {phase === 'loading' && <div className={s.loading}>Loading payment status...</div>}

            {phase === 'no-allocation' && (
              <div className={styles.paymentState}>
                <div className={styles.paymentStateIcon}>🔒</div>
                <h2>No approved supervisor allocation</h2>
                <p>You must choose a supervisor, select a plan, and have your request accepted before making a payment.</p>
                <button type="button" className={styles.paymentBtn} onClick={goFindSupervisor}>
                  Find a Supervisor →
                </button>
              </div>
            )}

            {phase === 'paid' && (
              <div className={`${styles.paymentState} ${styles.paymentStateSuccess}`}>
                <div className={styles.paymentStateIcon}>✅</div>
                <h2>Payment Completed</h2>
                <p>
                  Your payment for <strong>{payment?.planTitle || 'your plan'}</strong> has been received. Full farm access is now unlocked.
                </p>
                <button type="button" className={styles.paymentBtn} onClick={goDashboard}>
                  Go to Dashboard →
                </button>
              </div>
            )}

            {phase === 'unpaid' && payment && (
              <>
                <div className={styles.paymentAmountRow}>
                  <span>Amount Due</span>
                  <strong>₹{Number(payment.amount || 0).toLocaleString('en-IN')}</strong>
                </div>
                <p className={styles.paymentPlanName}>{payment.planTitle || 'Supervision Plan'}</p>

                <div className={styles.paymentQrBox}>
                  <div className={styles.paymentQrLabel}>Scan the FarmOps demo QR to pay</div>
                  {payment.qrImage ? (
                    <img src={payment.qrImage} alt="FarmOps demo payment QR" className={styles.paymentQrImg} />
                  ) : null}
                  <div className={styles.paymentQrMeta}>
                    <div><strong>UPI ID:</strong> {payment.upiId || '—'}</div>
                    <div><strong>Pay to:</strong> {payment.companyName || '—'}</div>
                  </div>
                </div>

                <button type="button" className={styles.paymentBtnSolid} onClick={handleConfirm} disabled={confirming}>
                  {confirming ? 'Confirming...' : "I've Made the Payment"}
                </button>
                <p className={styles.paymentHelp}>
                  After scanning and simulating the payment, click the button above to confirm. The system will then mark your access as Paid.
                </p>
              </>
            )}

            {phase === 'error' && (
              <div className={styles.paymentState}>
                <div className={styles.paymentStateIcon}>⚠️</div>
                <h2>Could not load payment</h2>
                <p>{error}</p>
                <button type="button" className={styles.paymentBtn} onClick={loadPayment}>
                  Retry
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
