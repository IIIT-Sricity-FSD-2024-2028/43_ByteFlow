/**
 * MySupervisionPlans — React port of frontend_V0/my-supervision-plans/.
 * Preserves layout, strings, API contracts, payment gating, and literal
 * out-of-scope redirects exactly. Cancelled statuses filter into the
 * rejected list but render nothing — preserved per original.
 */
import { useCallback, useEffect, useState } from 'react';
import * as api from '../../services/endpoints';
import { on, off } from '../../services/socket';
import styles from './MySupervisionPlans.module.css';

function showToast(message, type) {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(message, type);
  }
}

function confirmDialog(message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog.confirm === 'function') {
    return window.dialog.confirm(message, options);
  }
  return Promise.resolve(false);
}

function billingInfo(item) {
  const cycleMap = { monthly: 'Monthly', yearly: 'Yearly', '5-years': '5 Years' };
  const cycleLabel = cycleMap[item.billingCycle] || (item.billingCycle || '');
  const parts = [];
  if (item.totalPrice != null) parts.push(`₹${Number(item.totalPrice).toLocaleString('en-IN')} total`);
  if (cycleLabel) parts.push(cycleLabel);
  if (item.farmSize) parts.push(`Farm size: ${item.farmSize}`);
  return parts.length ? ` • ${parts.join(' • ')}` : '';
}

export default function MySupervisionPlans({ onNavigate }) {
  const [supervisions, setSupervisions] = useState(null);
  const [paymentInfo, setPaymentInfo] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  // G-20: resubmit form + request-again feedback
  const [resubmitFor, setResubmitFor] = useState(null);
  const [resubmitNotes, setResubmitNotes] = useState('');
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const loadMySupervisionStatus = useCallback(async () => {
    try {
      const data = await api.getMyFarmerSupervisions();
      setSupervisions(data || []);
      setLoadFailed(false);

      let payment = null;
      try {
        payment = await api.getPaymentStatus();
      } catch (e) { /* ignore - payment screen handles errors */ }
      setPaymentInfo(payment);
    } catch (error) {
      console.error('Failed to load my supervision status:', error);
      // Catch path in the original renders the same empty state.
      setSupervisions([]);
      setPaymentInfo(null);
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function init() {
      // Identity always comes from the authenticated session; never rewrite
      // it from a cached browser value.
      await api.ensureFarmerUser();
      if (!cancelled) await loadMySupervisionStatus();
    }
    init();

    window.loadMySupervisionStatus = loadMySupervisionStatus;
    window.openChatWithSupervisor = openChatWithSupervisor;
    window.cancelMySupervision = cancelMySupervision;

    const handler = () => loadMySupervisionStatus();
    on('supervisions:change', handler);
    return () => {
      cancelled = true;
      delete window.loadMySupervisionStatus;
      delete window.openChatWithSupervisor;
      delete window.cancelMySupervision;
      off('supervisions:change', handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadMySupervisionStatus]);

  function openChatWithSupervisor(supId, supName) {
    localStorage.setItem('chatWithUserId', supId.toString());
    localStorage.setItem('chatWithUserName', supName);
    if (onNavigate) onNavigate('chat-with-supervisor');
  }

  /** G-20: re-raise an expired request (creates a linked new request). */
  async function requestAgain(item) {
    setActionError('');
    setActionBusy(true);
    try {
      await api.requestSupervisionAgain(item.id);
      await loadMySupervisionStatus();
    } catch (error) {
      setActionError(error?.message || 'Could not send the request again.');
    } finally {
      setActionBusy(false);
    }
  }

  /** G-20: resubmit after the supervisor asked for changes (same request id). */
  async function submitResubmit(event) {
    event.preventDefault();
    if (!resubmitFor) return;
    setActionError('');
    setActionBusy(true);
    try {
      await api.resubmitSupervision(resubmitFor.id, { notes: resubmitNotes });
      setResubmitFor(null);
      setResubmitNotes('');
      await loadMySupervisionStatus();
    } catch (error) {
      setActionError(error?.message || 'Could not resubmit the request.');
    } finally {
      setActionBusy(false);
    }
  }

  async function cancelMySupervision(supervisionId) {
    const confirmed = await confirmDialog('Are you sure you want to cancel this supervision request / agreement?', {
      title: 'Cancel Supervision',
      confirmText: 'Yes, Cancel',
      cancelText: 'No, Keep It',
      destructive: true,
    });
    if (!confirmed) return;
    try {
      await api.cancelSupervision(supervisionId);
      showToast('Supervision cancelled.');
      await loadMySupervisionStatus();
    } catch (err) {
      console.error('Failed to cancel supervision:', err);
      showToast('Failed to cancel supervision', 'error');
    }
  }

  function goDiscover() {
    if (onNavigate) onNavigate('find-supervisor');
  }

  function renderEmpty() {
    return (
      <div className={styles.supervisionState}>
        <p className={styles.supervisionStateTitle}>No Supervisor Allocation Requests Yet</p>
        <p className={styles.supervisionStateHint}>Browse verified supervisors and select one of the three FarmOps plans to send your allocation request.</p>
        <button className={styles.discoverInlineBtn} id="discoverInlineBtn" onClick={goDiscover}>
          🔍 Discover Supervisors &amp; Choose Plan
        </button>
      </div>
    );
  }

  function renderContainer() {
    if (!supervisions || supervisions.length === 0) return renderEmpty();

    const activeList = supervisions.filter((s) => s.status === 'accepted');
    const pendingList = supervisions.filter((s) => s.status === 'pending');
    const otherList = supervisions.filter((s) =>
      ['rejected', 'cancelled', 'expired', 'changes_requested'].includes(s.status),
    );

    return (
      <div className={styles.supervisionList}>
        {actionError ? (
          <p className={styles.actionError} role="alert" data-testid="supervision-action-error">
            {actionError}
          </p>
        ) : null}
        {activeList.length > 0 && paymentInfo && paymentInfo.paymentStatus !== 'paid' && (
          <div className={styles.paymentRequiredBox}>
            <div className={styles.supervisionBoxLeft}>
              <div className={`${styles.supervisionAvatar} ${styles.blue}`}>₹</div>
              <div>
                <div className={styles.supervisionNameRow}>
                  <span className={styles.supervisionName}>Payment Required</span>
                  <span className={`${styles.badge} ${styles.badgePending}`}>Pending Payment</span>
                </div>
                <div className={`${styles.supervisionPlanLine} ${styles.blue}`}>
                  Plan: {paymentInfo.planTitle || 'Supervision Plan'} — ₹{Number(paymentInfo.amount || 0).toLocaleString('en-IN')}
                </div>
                <div className={`${styles.supervisionSub} ${styles.blue}`}>
                  Your supervisor allocation is approved. Complete the dummy payment to unlock full farm access.
                </div>
              </div>
            </div>
            <button className={styles.actionBtn} onClick={() => { if (onNavigate) onNavigate('payment'); else window.location.assign('/farmer/payment'); }}>💳 Complete Payment</button>
          </div>
        )}
        {activeList.length > 0 && paymentInfo && paymentInfo.paymentStatus === 'paid' && (
          <div className={styles.paymentDoneBox}>
            <span className={styles.supervisionName}>✅ Payment Completed — Full Farm Access Unlocked</span>
          </div>
        )}

        {activeList.map((item) => {
          const snap = item.planSnapshot || {};
          const services = Array.isArray(snap.services) ? snap.services : [snap.services];
          const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();
          return (
            <div className={styles.activeSupervisionBox} key={item.id}>
              <div className={styles.supervisionBoxLeft}>
                <div className={`${styles.supervisionAvatar} ${styles.green}`}>{avatarInitial}</div>
                <div>
                  <div className={styles.supervisionNameRow}>
                    <span className={styles.supervisionName}>Supervisor: {item.supervisorName}</span>
                    <span className={`${styles.badge} ${styles.badgeActive}`}>Allocation Accepted</span>
                  </div>
                  <div className={styles.supervisionPlanLine}>
                    Plan: {snap.title || 'Supervision Plan'} — ₹{snap.price || 0} <span className={styles.supervisionMuted}>/ {snap.duration || '3 Months'}</span>{billingInfo(item)}
                  </div>
                  <div className={styles.supervisionSub}>
                    <strong>Services:</strong> {services.join(', ')} • <strong>Frequency:</strong> {snap.frequency || 'Weekly'}
                  </div>
                  <div className={`${styles.supervisionSub} ${styles.muted}`}>
                    Start Date: {item.startDate || item.requestedStartDate || 'Active'} • End Date: {item.endDate || 'Ongoing'}
                  </div>
                </div>
              </div>
              <div className={styles.supervisionBoxActions}>
                <button className={styles.actionBtn} onClick={() => openChatWithSupervisor(item.supervisorId, item.supervisorName)}>💬 Chat with Supervisor</button>
                <button className={`${styles.actionBtn} ${styles.danger}`} onClick={() => cancelMySupervision(item.id)}>Cancel</button>
              </div>
            </div>
          );
        })}

        {pendingList.map((item) => {
          const snap = item.planSnapshot || {};
          const avatarInitial = (item.supervisorName || 'S').charAt(0).toUpperCase();
          const reqDate = item.createdAt
            ? new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
            : 'Recently';
          return (
            <div className={styles.pendingSupervisionBox} key={item.id}>
              <div className={styles.supervisionBoxLeft}>
                <div className={`${styles.supervisionAvatar} ${styles.amber}`}>{avatarInitial}</div>
                <div>
                  <div className={styles.supervisionNameRow}>
                    <span className={styles.supervisionName}>Supervisor: {item.supervisorName}</span>
                    <span className={`${styles.badge} ${styles.badgePending}`}>⏳ Allocation Request Pending</span>
                  </div>
                  <div className={`${styles.supervisionPlanLine} ${styles.amber}`}>
                    Plan: {snap.title || 'Supervision Plan'} — ₹{snap.price || 0} <span className={styles.supervisionMuted}>/ {snap.duration || '3 Months'}</span>{billingInfo(item)}
                  </div>
                  <div className={`${styles.supervisionSub} ${styles.amber}`}>
                    <strong>Requested On:</strong> {reqDate} • <strong>Requested Start Date:</strong> {item.requestedStartDate || 'Asap'}
                  </div>
                  {item.notes ? <div className={`${styles.supervisionSub} ${styles.amber} ${styles.italic}`}>&quot;Notes: {item.notes}&quot;</div> : null}
                </div>
              </div>
              <button className={styles.actionBtn} onClick={() => cancelMySupervision(item.id)}>Cancel Allocation Request</button>
            </div>
          );
        })}

        {otherList.map((item) => {
          if (item.status === 'changes_requested') {
            const editing = resubmitFor && Number(resubmitFor.id) === Number(item.id);
            return (
              <div className={styles.pendingSupervisionBox} key={item.id} data-status="changes_requested">
                <div className={styles.supervisionBoxLeft}>
                  <div>
                    <div className={styles.supervisionNameRow}>
                      <span className={styles.supervisionName}>Supervisor: {item.supervisorName}</span>
                      <span className={`${styles.badge} ${styles.badgePending}`}>✏️ Changes requested</span>
                    </div>
                    <div className={`${styles.supervisionSub} ${styles.amber}`}>
                      Plan: {item.planSnapshot?.title || 'Supervision Plan'}
                      {billingInfo(item)}
                    </div>
                    <div className={`${styles.supervisionSub} ${styles.amber}`} data-testid={`change-request-${item.id}`}>
                      <strong>Supervisor says:</strong> {item.changeRequest || 'Please update your request.'}
                    </div>
                    {editing ? (
                      <form onSubmit={submitResubmit} className={styles.resubmitForm} data-testid={`resubmit-form-${item.id}`}>
                        <textarea
                          value={resubmitNotes}
                          onChange={(e) => setResubmitNotes(e.target.value)}
                          placeholder="Describe the changes you made (optional)"
                          rows={3}
                        />
                        <div className={styles.resubmitActions}>
                          <button type="submit" className={styles.actionBtn} disabled={actionBusy}>
                            {actionBusy ? 'Sending…' : 'Resubmit Request'}
                          </button>
                          <button type="button" className={styles.actionBtn} onClick={() => { setResubmitFor(null); setActionError(''); }}>
                            Discard
                          </button>
                        </div>
                      </form>
                    ) : (
                      <button
                        type="button"
                        className={styles.actionBtn}
                        onClick={() => { setResubmitFor(item); setResubmitNotes(item.notes || ''); setActionError(''); }}
                      >
                        Edit &amp; Resubmit
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          }
          if (item.status === 'expired') {
            return (
              <div className={styles.rejectedSupervisionBox} key={item.id} data-status="expired">
                <div>
                  <div className={styles.supervisionName}>⌛ No response — request expired</div>
                  <div className={styles.supervisionSub}>
                    Supervisor: {item.supervisorName} • Plan: {item.planSnapshot?.title || 'Plan'}
                    {billingInfo(item)}
                  </div>
                </div>
                <button
                  type="button"
                  className={styles.actionBtn}
                  onClick={() => requestAgain(item)}
                  disabled={actionBusy}
                  data-testid={`request-again-${item.id}`}
                >
                  {actionBusy ? 'Sending…' : 'Request Again'}
                </button>
              </div>
            );
          }
          if (item.status !== 'rejected') return null;
          return (
            <div className={styles.rejectedSupervisionBox} key={item.id}>
              <div>
                <div className={styles.supervisionName}>❌ Request Declined by {item.supervisorName}</div>
                <div className={styles.supervisionSub}>
                  Plan: {item.planSnapshot?.title || 'Plan'} (₹{(item.totalPrice ?? item.planSnapshot?.price) || 0}){billingInfo(item)} {item.rejectionReason ? `• Reason: "${item.rejectionReason}"` : ''}
                </div>
              </div>
              <span className={`${styles.badge} ${styles.badgeRejected}`}>Rejected</span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.registerContainer}>
        <a href="#" onClick={(e) => { e.preventDefault(); if (onNavigate) onNavigate('dashboard'); }} className={styles.backLink}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back
        </a>
        <div className={`${styles.registerCard} ${styles.supervisionCard}`}>
          <div className={styles.cardHeader}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles.cardTitle}>My Supervision &amp; Service Plans</h1>
            <p className={styles.cardSubtitle}>Track active supervisor guidance and submitted scheme requests</p>
          </div>

          <div className={styles.cardContent}>
            <div className={styles.supervisionPanel}>
              <div className={styles.supervisionPanelHeader}>
                <h3>My Supervision &amp; Service Plans</h3>
                <button type="button" className={styles.browsePlansBtn} id="discoverSupervisorsBtn" onClick={goDiscover}>
                  + Browse Supervisors &amp; Plans
                </button>
              </div>
              <div id="mySupervisionContainer">
                {supervisions === null && !loadFailed ? (
                  <div className={styles.loading}>Loading supervision status...</div>
                ) : renderContainer()}
              </div>
            </div>

            <button
              type="button"
              className={styles.registerButton}
              id="continueBtn"
              onClick={() => { if (onNavigate) onNavigate('dashboard'); }}
            >
              Continue to Dashboard
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
