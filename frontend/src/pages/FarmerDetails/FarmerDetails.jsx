/**
 * FarmerDetails — React port of frontend_V0/supervisor-plans/farmer-details.*.
 * Loads full farmer profile, subscription plan, payment distribution, and crops.
 * Preserves layout, strings, fallbacks, and error states exactly.
 */
import { useEffect, useState } from 'react';
import * as api from '../../services/endpoints';
import styles from './FarmerDetails.module.css';

function fmtINR(n) {
  return Number(n || 0).toLocaleString('en-IN');
}

export default function FarmerDetails({ onBack, onNavigate, params }) {
  const [state, setState] = useState({ status: 'loading', data: null, error: null });

  useEffect(() => {
    const rawId = params?.id ?? params?.farmerId ?? null;
    const farmerId = parseInt(rawId, 10);
    if (!farmerId) {
      setState({
        status: 'error',
        data: null,
        error: { title: 'Invalid Farmer ID', message: 'No valid farmer identifier was provided in the request URL.' },
      });
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        const [userRes, connectedListRes, cropsRes] = await Promise.allSettled([
          api.getUser(farmerId),
          api.getSupervisorConnectedFarmers(),
          api.getCrops(),
        ]);
        const farmerUser = userRes.status === 'fulfilled' ? userRes.value : null;
        const connectedList = connectedListRes.status === 'fulfilled' && Array.isArray(connectedListRes.value) ? connectedListRes.value : [];
        const allCrops = cropsRes.status === 'fulfilled' && Array.isArray(cropsRes.value) ? cropsRes.value : [];

        if (!farmerUser && connectedList.length === 0) {
          if (!cancelled) {
            setState({
              status: 'error',
              data: null,
              error: { title: 'Farmer Not Found', message: `No profile or supervisor allocation found for Farmer #${farmerId}.` },
            });
          }
          return;
        }

        const connectedInfo = connectedList.find((f) => Number(f.farmerId) === Number(farmerId)) || null;
        const farmerCrops = allCrops.filter((c) => Number(c.createdBy) === Number(farmerId));
        if (!cancelled) setState({ status: 'ready', data: { farmerUser, connectedInfo, farmerCrops, farmerId }, error: null });
      } catch (err) {
        console.error('Failed to load farmer details:', err);
        if (!cancelled) {
          setState({
            status: 'error',
            data: null,
            error: { title: 'Could Not Load Farmer', message: err.message || 'An unexpected error occurred while fetching farmer data.' },
          });
        }
      }
    }
    load();
    return () => { cancelled = true; };
  }, [params]);

  function goDashboard() {
    if (typeof onBack === 'function') onBack();
    else if (typeof onNavigate === 'function') onNavigate('supervisor-dashboard');
    else window.location.href = '/supervisor/dashboard';
  }

  if (state.status === 'loading') {
    return (
      <div className={styles['farmer-details-wrapper']}>
        <Header name="Farmer Details" meta="Loading farmer information..." pill="Loading..." pillClass="" onBack={goDashboard} />
        <main className={styles['details-content']} id="detailsContent">
          <div className={styles['loading-box']}>
            <div className={styles.spinner} />
            <p>Loading farmer details from backend...</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (state.status === 'error') {
    return (
      <div className={styles['farmer-details-wrapper']}>
        <Header name="Farmer Details" meta="Loading farmer information..." pill="Loading..." pillClass="" onBack={goDashboard} />
        <main className={styles['details-content']} id="detailsContent">
          <div className={styles['error-box']}>
            <div className={styles['error-icon']}>⚠️</div>
            <h2>{state.error.title}</h2>
            <p>{state.error.message}</p>
            <button className={styles['back-link-btn']} onClick={goDashboard}>← Return to Dashboard</button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const { farmerUser, connectedInfo, farmerCrops, farmerId } = state.data;
  const farmerName = farmerUser?.name || connectedInfo?.farmerName || `Farmer #${farmerId}`;
  const farmerEmail = farmerUser?.email || connectedInfo?.farmerEmail || 'N/A';
  const farmerPhone = farmerUser?.phone || connectedInfo?.farmerPhone || 'N/A';
  const profile = farmerUser?.farmerProfile || {};
  const landDetails = profile?.landDetails || profile?.farmDetails || {};

  const locationStr = profile?.location
    ? [profile.location.villageTown, profile.location.district, profile.location.state].filter(Boolean).join(', ')
    : (farmerUser?.location || connectedInfo?.farmerLocation || 'Location not specified');

  const farmerType = profile?.farmerType || landDetails?.ownershipType || connectedInfo?.farmerType || 'Standard Farmer';
  const totalAcreage = landDetails?.totalAcreage || landDetails?.area || farmerUser?.totalAcreage || 'N/A';
  const soilType = landDetails?.soilType || farmerUser?.soilType || 'Alluvial / Standard';
  const irrigationType = landDetails?.irrigationSource || landDetails?.irrigationType || 'Drip / Canal';

  const isPaid = connectedInfo?.paymentStatus === 'paid' || farmerUser?.paymentStatus === 'paid';

  const grossAmount = Number(connectedInfo?.grossAmount || connectedInfo?.paymentAmount || connectedInfo?.planPrice || 0);
  const supAmount = Number(connectedInfo?.supervisorAmount !== undefined ? connectedInfo.supervisorAmount : Math.round(grossAmount * 0.90 * 100) / 100);
  const orgAmount = Number(connectedInfo?.organizationAmount !== undefined ? connectedInfo.organizationAmount : Math.round(grossAmount * 0.10 * 100) / 100);
  const txnId = connectedInfo?.txnId || 'N/A (Pending confirmation)';
  const paidDate = connectedInfo?.paidAt
    ? new Date(connectedInfo.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : (isPaid ? 'Completed' : 'Pending');

  const planTitle = connectedInfo?.planTitle || farmerUser?.activePlanTitle || 'Supervision Plan';
  const planDuration = connectedInfo?.planDuration || '3 Months';
  const planFrequency = connectedInfo?.planFrequency || 'Weekly';
  const planServices = Array.isArray(connectedInfo?.planServices) ? connectedInfo.planServices : ['Soil Analysis', 'Crop Planning', 'Advisory Visits'];

  return (
    <div className={styles['farmer-details-wrapper']}>
      <Header
        name={farmerName}
        meta={`Farmer ID: #${farmerId} • ${locationStr}`}
        pill={isPaid ? '✓ Access Paid' : '⏳ Payment Pending'}
        pillClass={isPaid ? styles.paid : styles.pending}
        onBack={goDashboard}
      />
      <main className={styles['details-content']} id="detailsContent">
        <div className={styles['details-grid']}>
          <div className={styles['details-col']}>
            <div className={`${styles.card} ${styles['detail-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                  <h2>Farmer Profile</h2>
                </div>
                <span className={styles['badge-type']}>{farmerType}</span>
              </div>
              <div className={styles['card-body']}>
                <div className={styles['info-table']}>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Full Name</span>
                    <span className={`${styles['info-value']} ${styles['font-bold']}`}>{farmerName}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Farmer ID</span>
                    <span className={styles['info-value']}>#{farmerId}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Phone</span>
                    <span className={styles['info-value']}>{farmerPhone}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Email</span>
                    <span className={styles['info-value']}>{farmerEmail}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Location</span>
                    <span className={styles['info-value']}>{locationStr}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Farm Size</span>
                    <span className={styles['info-value']}>{String(totalAcreage)} Acres</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Soil Type</span>
                    <span className={styles['info-value']}>{soilType}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Irrigation</span>
                    <span className={styles['info-value']}>{irrigationType}</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={`${styles.card} ${styles['detail-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                  <h2>Crops & Farm Planning ({farmerCrops.length})</h2>
                </div>
              </div>
              <div className={styles['card-body']}>
                {farmerCrops.length === 0 ? (
                  <div className={styles['no-crops-msg']}>No active crop records registered for this farmer yet.</div>
                ) : (
                  <div className={styles['crops-list']}>
                    {farmerCrops.map((crop, idx) => {
                      const health = crop.health !== undefined ? crop.health : 85;
                      return (
                        <div key={crop.id ?? idx} className={styles['crop-item']}>
                          <div className={styles['crop-header']}>
                            <div>
                              <strong className={styles['crop-name']}>{crop.name}</strong>
                              <span className={styles['crop-variety']}>({crop.variety || 'Standard'})</span>
                            </div>
                            <span className={`${styles['crop-status-badge']} ${styles[crop.status || 'growing'] || ''}`}>{crop.status || 'Growing'}</span>
                          </div>
                          <div className={styles['crop-meta-grid']}>
                            <div><span>Field:</span> <strong>{crop.field || 'Field A'}</strong></div>
                            <div><span>Season:</span> <strong>{crop.season || 'Kharif'}</strong></div>
                            <div><span>Area:</span> <strong>{String(crop.area || 0)} Acres</strong></div>
                            <div><span>Sowing:</span> <strong>{crop.sowingDate || 'N/A'}</strong></div>
                          </div>
                          <div className={styles['crop-health-row']}>
                            <span>Health Score: <strong>{health}%</strong></span>
                            <div className={styles['health-bar']}><div className={styles['health-fill']} style={{ width: `${health}%` }} /></div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={styles['details-col']}>
            <div className={`${styles.card} ${styles['detail-card']} ${styles['payment-highlight-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2"><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></svg>
                  <h2>Payment & Financial Distribution</h2>
                </div>
                <span className={`${styles['status-badge']} ${isPaid ? styles.paid : styles.pending}`}>{isPaid ? '✓ Paid' : '⏳ Pending'}</span>
              </div>
              <div className={styles['card-body']}>
                <div className={styles['payout-summary-box']}>
                  <div className={styles['payout-box-header']}>
                    <span>Gross Farmer Payment (100%)</span>
                    <span className={styles['gross-amount-big']}>₹{fmtINR(grossAmount)}</span>
                  </div>
                  <div className={styles['payout-split-grid']}>
                    <div className={`${styles['payout-split-card']} ${styles['supervisor-split']}`}>
                      <div className={styles['split-label']}>Supervisor Credit (90%)</div>
                      <div className={styles['split-amount']}>₹{fmtINR(supAmount)}</div>
                      <div className={styles['split-desc']}>Direct earnings credited to supervisor</div>
                    </div>
                    <div className={`${styles['payout-split-card']} ${styles['org-split']}`}>
                      <div className={styles['split-label']}>Organization Share (10%)</div>
                      <div className={styles['split-amount']}>₹{fmtINR(orgAmount)}</div>
                      <div className={styles['split-desc']}>Platform and administrative deduction</div>
                    </div>
                  </div>
                </div>

                <div className={styles['info-table']} style={{ marginTop: 16 }}>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Transaction ID</span>
                    <span className={`${styles['info-value']} ${styles['font-mono']}`}>{txnId}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Payment Status</span>
                    <span className={`${styles['info-value']} ${isPaid ? styles['text-green'] : styles['text-amber']} ${styles['font-bold']}`}>
                      {isPaid ? 'Completed & Verified' : 'Awaiting Payment'}
                    </span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Payment Date</span>
                    <span className={styles['info-value']}>{paidDate}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Currency</span>
                    <span className={styles['info-value']}>INR (₹)</span>
                  </div>
                </div>
              </div>
            </div>

            <div className={`${styles.card} ${styles['detail-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                  <h2>Subscribed Plan & Agreement</h2>
                </div>
              </div>
              <div className={styles['card-body']}>
                <div className={styles['plan-hero-box']}>
                  <h3 className={styles['plan-hero-title']}>{planTitle}</h3>
                  <div className={styles['plan-hero-price']}>₹{fmtINR(grossAmount)} <span>/ {planDuration}</span></div>
                </div>

                <div className={styles['info-table']} style={{ marginTop: 14 }}>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Visit Frequency</span>
                    <span className={styles['info-value']}>{planFrequency}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Start Date</span>
                    <span className={styles['info-value']}>{connectedInfo?.startDate || 'Active'}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>End Date</span>
                    <span className={styles['info-value']}>{connectedInfo?.endDate || 'Open / Recurring'}</span>
                  </div>
                  <div className={styles['info-row']}>
                    <span className={styles['info-label']}>Billing Cycle</span>
                    <span className={styles['info-value']}>{connectedInfo?.billingCycle || 'Monthly'}</span>
                  </div>
                </div>

                <div className={styles['services-subhead']}>Included Plan Services</div>
                <div className={styles['services-tag-list']}>
                  {planServices.map((s) => <span key={s} className={styles['service-pill']}>✓ {s}</span>)}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}

function Header({ name, meta, pill, pillClass, onBack }) {
  return (
    <header className={styles['main-header']}>
      <div className={styles['header-left']}>
        <button className={styles['back-btn']} onClick={onBack} title="Back to Dashboard">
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
          <h1 id="farmerHeaderName">{name}</h1>
          <p id="farmerHeaderMeta">{meta}</p>
        </div>
      </div>
      <div className={styles['header-actions']}>
        <span className={`${styles['status-pill']} ${pillClass || ''}`} id="paymentStatusPill">{pill}</span>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer className={styles['main-footer']}>
      <p>© 2024 FarmOps. All rights reserved.</p>
    </footer>
  );
}
