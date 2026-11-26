/**
 * FarmerDetails — React port of frontend_V0/supervisor-plans/farmer-details.*.
 * Loads full farmer profile, subscription plan, payment distribution, and crops.
 * Farm, crop and weather data only load for a farmer being supervised; missing
 * values say so instead of showing a plausible default.
 */
import { useCallback, useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import * as api from '../../services/endpoints';
import FarmConditions from '../../features/farmWeather/FarmConditions';
import { fetchFarmDetails } from '../../features/farmWeather/weatherSlice';
import { formatArea } from '../../features/farmWeather/constants';
import useSocketEvent from '../../hooks/useSocketEvent';
import styles from './FarmerDetails.module.css';
import { goTo } from '../../services/navigation';

const REFRESH_MS = 5 * 60_000;

function fmtINR(n) {
  return Number(n || 0).toLocaleString('en-IN');
}

export default function FarmerDetails({ onBack, onNavigate, params }) {
  const dispatch = useDispatch();
  const [connectedState, setConnectedState] = useState({ data: null, error: null });
  const farmWeatherState = useSelector((state) => state.farmWeather);

  const farmerId = parseInt(params?.id ?? params?.farmerId, 10);
  const farmerKey = String(farmerId);
  const farm = farmWeatherState.farmDetailsById[farmerKey];
  const farmStatus = farmWeatherState.farmDetailsStatusById[farmerKey] || 'idle';
  const farmError = farmWeatherState.farmDetailsErrorById[farmerKey];

  const load = useCallback(async () => {
    if (!farmerId) {
      setConnectedState({
        data: null,
        error: { title: 'Invalid Farmer ID', message: 'No valid farmer identifier was provided in the request URL.' },
      });
      return;
    }
    dispatch(fetchFarmDetails(farmerId));
    try {
      const connectedList = await api.getSupervisorConnectedFarmers();
      const connectedInfo = Array.isArray(connectedList)
        ? connectedList.find((f) => Number(f.farmerId) === farmerId) || null
        : null;
      setConnectedState({ data: connectedInfo, error: null });
    } catch (err) {
      setConnectedState((previous) => ({
        data: previous.data,
        error: { title: 'Could Not Load Farmer', message: err.message || 'Could not load payment details.' },
      }));
    }
  }, [dispatch, farmerId]);

  useEffect(() => {
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [load]);
  useSocketEvent('weather-warnings:change', load);

  function goDashboard() {
    if (typeof onBack === 'function') onBack();
    else if (typeof onNavigate === 'function') onNavigate('supervisor-dashboard');
    else goTo('/supervisor/dashboard');
  }

  if ((farmStatus === 'idle' || farmStatus === 'loading') && !farm) {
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

  if (!farm || farmStatus === 'error' || connectedState.error) {
    const error = connectedState.error || {
      title: 'Could Not Load Farmer',
      message: farmError || 'An unexpected error occurred while fetching farmer data.',
    };
    return (
      <div className={styles['farmer-details-wrapper']}>
        <Header name="Farmer Details" meta="Loading farmer information..." pill="Loading..." pillClass="" onBack={goDashboard} />
        <main className={styles['details-content']} id="detailsContent">
          <div className={styles['error-box']}>
            <div className={styles['error-icon']}>⚠️</div>
            <h2>{error.title}</h2>
            <p>{error.message}</p>
            <button className={styles['back-link-btn']} onClick={goDashboard}>← Return to Dashboard</button>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const connectedInfo = connectedState.data;
  const { farmer, crops } = farm;
  const address = farmer.address || {};
  const locationStr = [address.villageTown, address.district, address.state, address.pinCode].filter(Boolean).join(', ') || 'Not provided';
  const areaUnit = farmer.farmAreaUnit;
  const plantedArea = crops
    .filter((crop) => crop.status !== 'planned')
    .reduce((sum, crop) => sum + Number(crop.area || 0), 0);
  const profileRows = [
    ['Full Name', farmer.name],
    ['Farmer ID', `#${farmer.id}`],
    ['Phone', farmer.phone && <a href={`tel:${farmer.phone}`}>{farmer.phone}</a>],
    ['Email', farmer.email],
    ['Farm Name', farmer.farmName],
    ['Location', locationStr],
    ['Land Area', formatArea(farmer.farmArea, areaUnit)],
    ['Planted Area', crops.length ? formatArea(Number(plantedArea.toFixed(2)), 'Acres') : null],
    ['Soil Type', farmer.soilType],
    ['Irrigation', farmer.irrigationSource],
    ['Ownership', farmer.ownership],
    ['Farming Method', farmer.farmingMethod],
    ['Experience', farmer.farmingExperience !== null ? `${farmer.farmingExperience} years` : null],
    ['Notes', farmer.notes],
  ];

  const isPaid = connectedInfo?.paymentStatus === 'paid';

  const grossAmount = Number(connectedInfo?.grossAmount || connectedInfo?.paymentAmount || connectedInfo?.planPrice || 0);
  const supAmount = Number(connectedInfo?.supervisorAmount !== undefined ? connectedInfo.supervisorAmount : Math.round(grossAmount * 0.90 * 100) / 100);
  const orgAmount = Number(connectedInfo?.organizationAmount !== undefined ? connectedInfo.organizationAmount : Math.round(grossAmount * 0.10 * 100) / 100);
  const txnId = connectedInfo?.txnId || 'N/A (Pending confirmation)';
  const paidDate = connectedInfo?.paidAt
    ? new Date(connectedInfo.paidAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
    : (isPaid ? 'Completed' : 'Pending');

  const planTitle = connectedInfo?.planTitle || 'Supervision Plan';
  const planDuration = connectedInfo?.planDuration || '3 Months';
  const planFrequency = connectedInfo?.planFrequency || 'Weekly';
  const planServices = Array.isArray(connectedInfo?.planServices) ? connectedInfo.planServices : ['Soil Analysis', 'Crop Planning', 'Advisory Visits'];

  return (
    <div className={styles['farmer-details-wrapper']}>
      <Header
        name={farmer.name}
        meta={`Farmer ID: #${farmerId} • ${locationStr}`}
        pill={isPaid ? '✓ Access Paid' : '⏳ Payment Pending'}
        pillClass={isPaid ? styles.paid : styles.pending}
        onBack={goDashboard}
      />
      <main className={styles['details-content']} id="detailsContent">
        <FarmConditions key={farmer.id} farmer={farmer} weather={farm.weather} warnings={farm.warnings} onChanged={load} />
        <div className={styles['details-grid']}>
          <div className={styles['details-col']}>
            <div className={`${styles.card} ${styles['detail-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></svg>
                  <h2>Farmer Profile</h2>
                </div>
              </div>
              <div className={styles['card-body']}>
                <div className={styles['info-table']}>
                  {profileRows.map(([label, value]) => (
                    <div key={label} className={styles['info-row']}>
                      <span className={styles['info-label']}>{label}</span>
                      <span className={styles['info-value']}>{value || 'Not provided'}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={`${styles.card} ${styles['detail-card']}`}>
              <div className={styles['card-header']}>
                <div className={styles['card-title-group']}>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
                  <h2>Current Crops ({crops.length})</h2>
                </div>
              </div>
              <div className={styles['card-body']}>
                {crops.length === 0 ? (
                  <div className={styles['no-crops-msg']}>This farmer has not recorded any current crops.</div>
                ) : (
                  <div className={styles['crops-list']}>
                    {crops.map((crop) => {
                      const cropRows = [
                        ['Land area', formatArea(crop.area, 'Acres')],
                        ['Soil', crop.soilType || (farmer.soilType && `${farmer.soilType} (farm)`)],
                        ['Irrigation', crop.irrigationType || (farmer.irrigationSource && `${farmer.irrigationSource} (farm)`)],
                        ['Field', crop.field],
                        ['Season', crop.season],
                        ['Sowing', crop.sowingDate],
                        ['Harvest', crop.harvestDate],
                        ['Expected yield', crop.expectedYield || null],
                        ['Budget', crop.estimatedBudget ? `₹${fmtINR(crop.estimatedBudget)}` : null],
                        ['Notes', crop.notes],
                      ];
                      return (
                        <div key={crop.id} className={styles['crop-item']}>
                          <div className={styles['crop-header']}>
                            <div>
                              <strong className={styles['crop-name']}>{crop.name}</strong>
                              {crop.variety && <span className={styles['crop-variety']}>({crop.variety})</span>}
                            </div>
                            <span className={`${styles['crop-status-badge']} ${styles[crop.status] || ''}`}>{crop.status}</span>
                          </div>
                          <div className={styles['crop-meta-grid']}>
                            {cropRows.map(([label, value]) => (
                              <div key={label}><span>{label}:</span> <strong>{value || 'Not recorded'}</strong></div>
                            ))}
                          </div>
                          {crop.health > 0 && (
                            <div className={styles['crop-health-row']}>
                              <span>Health Score: <strong>{crop.health}%</strong></span>
                              <div className={styles['health-bar']}><div className={styles['health-fill']} style={{ width: `${crop.health}%` }} /></div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
                {farm.harvestedCount > 0 && <p>{farm.harvestedCount} harvested crop(s) not shown.</p>}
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
