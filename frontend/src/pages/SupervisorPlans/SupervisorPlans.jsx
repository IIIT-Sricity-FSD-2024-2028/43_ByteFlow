/**
 * SupervisorPlans — React port of frontend_V0/supervisor-plans/.
 * Shows capacity, connected farmers + subscriptions + payment distribution, and plans.
 * Preserves layout, strings, API contracts, and out-of-scope literal redirects exactly.
 */
import { useEffect, useState } from 'react';
import * as api from '../../services/endpoints';
import { LANDING_URL } from '../../services/storage';
import styles from './SupervisorPlans.module.css';

const MAX_CAPACITY = 9;

function fmtINR(n) {
  return Number(n || 0).toLocaleString('en-IN');
}

export default function SupervisorPlans({ onNavigate }) {
  const [plans, setPlans] = useState(null); // null = loading
  const [connectedFarmers, setConnectedFarmers] = useState(null); // null = loading

  useEffect(() => {
    const supervisorId = parseInt(localStorage.getItem('userId'), 10);
    if (!supervisorId) {
      window.location.href = LANDING_URL;
      return;
    }
    let cancelled = false;

    async function loadPlans() {
      try {
        return await api.getSupervisorPlans(supervisorId);
      } catch (error) {
        console.error('Failed to load plans:', error);
        return [];
      }
    }

    async function loadConnectedFarmers() {
      try {
        const res = await api.getSupervisorConnectedFarmers();
        return Array.isArray(res) ? res : [];
      } catch (error) {
        console.error('Failed to load connected farmers:', error);
        // Fallback to incoming supervisions if payments endpoint fails
        try {
          const rawSupervisions = await api.getMySupervisorSupervisions();
          const list = Array.isArray(rawSupervisions) ? rawSupervisions : (rawSupervisions?.supervisions || []);
          return list.filter((s) => s.status === 'accepted').map((s) => {
            const gross = Number(s.totalPrice || s.planSnapshot?.price || 0);
            const org = Math.round(gross * 0.10 * 100) / 100;
            const sup = Math.round((gross - org) * 100) / 100;
            return {
              farmerId: s.farmerId,
              farmerName: s.farmerName || `Farmer #${s.farmerId}`,
              farmerEmail: s.farmerEmail,
              farmerPhone: s.farmerPhone,
              farmerLocation: s.farmerLocation || 'N/A',
              farmerType: 'Standard Farmer',
              planTitle: s.planSnapshot?.title || 'Supervision Plan',
              planCode: s.planCode || 'standard',
              paymentAmount: gross,
              grossAmount: gross,
              supervisorAmount: sup,
              organizationAmount: org,
              organizationDeduction: org,
              paymentStatus: 'paid',
              txnId: null,
              startDate: s.startDate || s.requestedStartDate,
              createdAt: s.createdAt,
            };
          });
        } catch (e) {
          return [];
        }
      }
    }

    Promise.all([loadPlans(), loadConnectedFarmers()]).then(([p, c]) => {
      if (!cancelled) {
        setPlans(p);
        setConnectedFarmers(c);
      }
    });
    return () => { cancelled = true; };
  }, []);

  const loadingFarmers = connectedFarmers === null;
  const loadingPlans = plans === null;
  const farmers = connectedFarmers || [];
  const totalFarmers = farmers.length;
  const pct = Math.min(100, Math.round((totalFarmers / MAX_CAPACITY) * 100));
  const fillClass = pct >= 100 ? `${styles['capacity-bar-fill']} ${styles.full}` : pct >= 70 ? `${styles['capacity-bar-fill']} ${styles.warning}` : styles['capacity-bar-fill'];

  const totalCredited = farmers.reduce((sum, f) => {
    if (f.paymentStatus === 'paid' || f.paymentStatus === 'completed') {
      return sum + Number(f.supervisorAmount || (f.grossAmount ? f.grossAmount * 0.9 : 0));
    }
    return sum;
  }, 0);

  function openFarmerDetails(farmerId) {
    if (!farmerId) return;
    if (typeof onNavigate === 'function') onNavigate('farmer-details', { id: farmerId });
  }

  return (
    <div className={styles['plans-wrapper']}>
      <header className={styles['main-header']}>
        <div className={styles['header-left']}>
          <button className={styles['back-btn']} onClick={() => onNavigate && onNavigate('supervisor-dashboard')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M19 12H5M12 19l-7-7 7-7" />
            </svg>
          </button>
          <div className={styles.logo}>
            <svg width="40" height="40" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="10" fill="#EDE9FE" />
              <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#7C3AED" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={styles['header-title-group']}>
            <h1>Service Plans & Capacity</h1>
            <p>Plan details, pricing, and farmer allocation</p>
          </div>
        </div>
        <div className={styles['header-actions']}>
          <div className={styles['capacity-badge']} id="totalCapacityBadge">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
              <circle cx="9" cy="7" r="4" />
              <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
              <path d="M16 3.13a4 4 0 0 1 0 7.75" />
            </svg>
            <span id="totalFarmersCount">{`${totalFarmers} / ${MAX_CAPACITY} Farmers`}</span>
          </div>
        </div>
      </header>

      <main className={styles['plans-content']}>
        <div className={styles['capacity-bar']} id="capacityBar">
          <div className={styles['capacity-bar-label']}>Supervisor Capacity</div>
          <div className={styles['capacity-bar-track']}>
            <div className={fillClass} id="capacityBarFill" style={{ width: `${loadingFarmers ? 0 : pct}%` }} />
          </div>
          <div className={styles['capacity-bar-stats']} id="capacityBarStats">
            {loadingFarmers ? 'Loading...' : `${totalFarmers} of ${MAX_CAPACITY} farmer slots used (${pct}% capacity)`}
          </div>
        </div>

        <section className={styles['connected-farmers-section']} id="connectedFarmersSection">
          <div className={styles['section-header-row']}>
            <div>
              <h2 className={styles['section-title']}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
                Connected Farmers & Subscriptions
              </h2>
              <p className={styles['section-subtitle']}>Active farmer allocations, subscriptions, and payment distribution (90% Supervisor Credit / 10% Org Share)</p>
            </div>
            <div className={styles['total-earnings-pill']} id="totalEarningsPill" style={{ display: !loadingFarmers && farmers.length > 0 ? 'inline-flex' : 'none' }}>
              <span>Total Credited: </span>
              <strong id="totalCreditedAmount">₹{fmtINR(totalCredited)}</strong>
            </div>
          </div>

          <div className={styles['connected-farmers-list']} id="connectedFarmersList">
            {loadingFarmers && <div className={styles.loading}>Loading connected farmers and payment data...</div>}
            {!loadingFarmers && farmers.length === 0 && (
              <div className={styles['empty-farmers-state']}>
                <div className={styles['empty-icon']}>
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#94A3B8" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <h3>No Connected Farmers Yet</h3>
                <p>When farmers select your supervision plan and their requests are accepted, their profiles, subscriptions, and credited payments (90% share) will appear here.</p>
              </div>
            )}
            {!loadingFarmers && farmers.map((farmer) => {
              const avatarInitial = (farmer.farmerName || 'F').charAt(0).toUpperCase();
              const gross = Number(farmer.grossAmount || farmer.paymentAmount || 0);
              const supervisorShare = Number(farmer.supervisorAmount !== undefined ? farmer.supervisorAmount : Math.round(gross * 0.90 * 100) / 100);
              const orgShare = Number(farmer.organizationAmount !== undefined ? farmer.organizationAmount : Math.round(gross * 0.10 * 100) / 100);
              const isPaid = farmer.paymentStatus === 'paid' || farmer.paymentStatus === 'completed';
              return (
                <div key={farmer.farmerId} className={styles['connected-farmer-card']} onClick={() => openFarmerDetails(farmer.farmerId)} title="Click to view full farmer profile, subscription, payments & crops">
                  <div className={styles['farmer-card-main']}>
                    <div className={styles['farmer-avatar-badge']}>{avatarInitial}</div>
                    <div className={styles['farmer-info-col']}>
                      <div className={styles['farmer-name-row']}>
                        <h3 className={styles['farmer-name-text']}>{farmer.farmerName}</h3>
                        <span className={styles['farmer-id-tag']}>ID: #{farmer.farmerId}</span>
                        <span className={styles['farmer-type-tag']}>{farmer.farmerType || 'Standard Farmer'}</span>
                      </div>
                      <div className={styles['farmer-meta-row']}>
                        <span className={styles['meta-item']}>
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                          {farmer.farmerLocation || 'Location not specified'}
                        </span>
                        {farmer.farmerPhone && (
                          <span className={styles['meta-item']}>
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                            {farmer.farmerPhone}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className={styles['farmer-plan-col']}>
                    <div className={styles['col-label']}>Subscribed Plan</div>
                    <div className={styles['plan-badge-title']}>{farmer.planTitle || 'Supervision Plan'}</div>
                    <div className={styles['col-subtext']}>Billing: {farmer.billingCycle || 'Monthly'}</div>
                  </div>

                  <div className={styles['farmer-payment-col']}>
                    <div className={styles['col-label']}>Payment & Distribution</div>
                    <div className={styles['gross-amount-row']}>
                      <span className={styles['gross-val']}>Gross: ₹{fmtINR(gross)}</span>
                      <span className={`${styles['status-badge']} ${isPaid ? styles.paid : styles.pending}`}>{isPaid ? '✓ Paid' : '⏳ Pending'}</span>
                    </div>
                    <div className={styles['split-pills-row']}>
                      <span className={styles['supervisor-share-pill']} title="90% credited to supervisor">
                        Supervisor (90%): <strong>₹{fmtINR(supervisorShare)}</strong>
                      </span>
                      <span className={styles['org-share-pill']} title="10% organization fee">
                        Org Fee (10%): ₹{fmtINR(orgShare)}
                      </span>
                    </div>
                    {farmer.txnId && (
                      <div className={styles['txn-ref-text']} title="Transaction ID">
                        <strong>Txn:</strong> {farmer.txnId}
                      </div>
                    )}
                  </div>

                  <div className={styles['farmer-card-arrow']}>
                    <span className={styles['view-details-cta']}>View Details</span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className={styles['plans-overview-section']}>
          <h2 className={styles['section-title']}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
              <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
            </svg>
            Service Plans & Offerings
          </h2>
          <div className={styles['plans-grid']} id="plansGrid">
            {loadingPlans && <div className={styles.loading}>Loading service plans...</div>}
            {!loadingPlans && (plans || []).length === 0 && <div className={styles['no-data']}>No service plans configured.</div>}
            {!loadingPlans && (plans || []).map((plan) => {
              const services = Array.isArray(plan.services) ? plan.services : [];
              const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : [];
              const currentFarmers = Number(plan.currentFarmers) || 0;
              const capacity = Number(plan.capacity) || 3;
              const isFull = Boolean(plan.isFull);
              const availSlots = plan.availableSlots !== undefined ? plan.availableSlots : Math.max(0, capacity - currentFarmers);
              const planPct = capacity > 0 ? Math.round((currentFarmers / capacity) * 100) : 0;

              const planTitleLower = (plan.title || '').toLowerCase();
              let tierClass = styles['plan-standard'];
              let tierLabel = 'Standard';
              if (planTitleLower.includes('premium')) {
                tierClass = styles['plan-premium'];
                tierLabel = 'Premium';
              } else if (planTitleLower.includes('advanced')) {
                tierClass = styles['plan-advanced'];
                tierLabel = 'Advanced';
              } else if (planTitleLower.includes('standard')) {
                tierClass = styles['plan-standard'];
                tierLabel = 'Standard';
              }

              const grossPrice = Number(plan.price || 0);
              const supShare = Math.round(grossPrice * 0.90 * 100) / 100;
              const orgShare = Math.round(grossPrice * 0.10 * 100) / 100;

              return (
                <div key={plan.id} className={`${styles['plan-card']} ${tierClass}`}>
                  <div className={styles['plan-header']}>
                    <div>
                      <h3 className={styles['plan-name']}>{plan.title}</h3>
                      <span className={styles['plan-tier-label']}>{tierLabel} Plan</span>
                    </div>
                    <div className={styles['plan-price']}>
                      <div className={styles.amount}>₹{fmtINR(grossPrice)}</div>
                      <div className={styles.period}>/ {plan.duration || '3 Months'}</div>
                    </div>
                  </div>

                  <div className={styles['plan-payout-info']}>
                    <span>Supervisor receives (90%): <strong>₹{fmtINR(supShare)}</strong></span>
                    <span>Org share (10%): ₹{fmtINR(orgShare)}</span>
                  </div>

                  <p className={styles['plan-description']}>{plan.description}</p>

                  <div className={styles['plan-section-label']}>Included Services</div>
                  <div className={styles['services-list']}>
                    {services.map((s) => <span key={s} className={styles['service-tag']}>✓ {s}</span>)}
                  </div>

                  <div className={styles['plan-section-label']}>Plan Details</div>
                  <div className={styles['plan-info-grid']}>
                    <div className={styles['plan-info-item']}>
                      <div className={styles.label}>Frequency</div>
                      <div className={styles.value}>{plan.frequency || 'Weekly'}</div>
                    </div>
                    <div className={styles['plan-info-item']}>
                      <div className={styles.label}>Duration</div>
                      <div className={styles.value}>{plan.duration || '3 Months'}</div>
                    </div>
                    <div className={styles['plan-info-item']} style={{ gridColumn: '1 / -1' }}>
                      <div className={styles.label}>Suitable Crops</div>
                      <div className={styles.value}>{crops.length > 0 ? crops.join(', ') : 'All crops'}</div>
                    </div>
                    {plan.limitations && (
                      <div className={styles['plan-info-item']} style={{ gridColumn: '1 / -1' }}>
                        <div className={styles.label}>Limitations</div>
                        <div className={styles.value}>{plan.limitations}</div>
                      </div>
                    )}
                  </div>

                  <div className={styles['plan-capacity']}>
                    <div className={styles['plan-capacity-header']}>
                      <span className={styles['plan-capacity-text']}>Farmer Allocation</span>
                      <span className={`${styles['plan-capacity-badge']} ${isFull ? styles.full : styles.available}`}>
                        {isFull ? '🔴 Full' : `🟢 ${availSlots} Slot${availSlots !== 1 ? 's' : ''} Open`}
                      </span>
                    </div>
                    <div className={styles['plan-capacity-bar']}>
                      <div className={`${styles['plan-capacity-fill']} ${isFull ? styles.full : ''}`} style={{ width: `${planPct}%` }} />
                    </div>
                    <div className={styles['plan-capacity-footer']}>
                      <span>{currentFarmers} of {capacity} farmers assigned</span>
                      <span>{planPct}% filled</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <footer className={styles['main-footer']}>
        <p>© 2024 FarmOps. All rights reserved.</p>
      </footer>
    </div>
  );
}
