/**
 * SubscribePlan — React port of frontend_V0/select-subscription/.
 * Farmer picks one of the supervisor's three FarmOps plans (+ billing cycle,
 * farm-size multiplier, start date, notes) and submits the allocation request
 * through the real supervisions API. The multiplier and cycles come from the
 * server, which also sets the final price.
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import * as api from '../../../services/endpoints';
import { isInRange, planStartLimits, today } from '../../../utils/dateLimits';
import styles from './SubscribePlan.module.css';
import FarmLocationStep from './FarmLocationStep';
import { goTo } from '../../../services/navigation';

const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const formatCurrency = (n) => Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });

export default function SubscribePlan({ onBack, onNavigate, supervisorId: routeSupervisorId }) {
  const [supervisor, setSupervisor] = useState(null);
  const [plans, setPlans] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [cycle, setCycle] = useState('monthly');
  const [startDate, setStartDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [pricing, setPricing] = useState(null);
  const [pricingError, setPricingError] = useState('');
  // The farm location (with land area) is asked here, before the plans, because
  // the price depends on the land area. null while it is being loaded.
  const [locationReady, setLocationReady] = useState(null);

  useEffect(() => {
    if (!locationReady) return undefined;
    let cancelled = false;
    setPricing(null);
    setPricingError('');
    api.getSupervisionPricing()
      .then((data) => !cancelled && setPricing(data))
      .catch((err) => !cancelled && setPricingError(err?.message || 'Could not work out the price for your land.'));
    return () => { cancelled = true; };
  }, [locationReady]);
  const onLocationReady = useCallback((ready) => {
    setLocationReady(ready);
    if (!ready) setSelectedPlan(null);
  }, []);
  const farmMultiplier = pricing?.multiplier ?? 1;
  const pkgMonthly = useCallback((pkg) => round2((pkg?.price || 0) * farmMultiplier), [farmMultiplier]);
  const cycleTotal = useCallback(
    (pkg, cycleKey) => {
      const c = pricing?.cycles[cycleKey];
      if (!c) return 0;
      return round2(pkgMonthly(pkg) * (1 - c.discount) * c.months);
    },
    [pkgMonthly, pricing],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setLoadError(null);
      try {
        let current = null;
        const qId = routeSupervisorId
          ? parseInt(routeSupervisorId, 10)
          : parseInt(new URLSearchParams(window.location.search).get('supervisorId') || '', 10);
        if (!qId) {
          // Discovery is radius- and coordinate-filtered server-side. This page
          // only ever receives a supervisor that the nearby page selected and
          // re-checked; falling back to a directory list would bypass that.
          if (!cancelled) setLoading(false);
          goTo('/farmer/supervisors');
          return;
        }
        current = await api.getSupervisorProfile(qId);
        if (cancelled) return;
        if (!current) {
          setLoadError('No verified supervisor found.');
          setPlans([]);
          setSupervisor(null);
          return;
        }
        setSupervisor(current);
        let list = Array.isArray(current.plans) ? current.plans : [];
        if (list.length === 0) {
          list = (await api.getSupervisorPlans(current.id)) || [];
        }
        if (!cancelled) setPlans(list);
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Failed to load plans for supervisor.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [routeSupervisorId]);

  function toast(message, type = 'success') {
    if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
      window.showToast(message, type);
    }
  }

  function selectPlan(plan, cycleKey) {
    if (plan.isFull || (plan.currentFarmers || 0) >= (plan.capacity || 3)) {
      toast('This plan is full (3/3 farmers). Please choose another available plan.', 'error');
      return;
    }
    setSelectedPlan(plan);
    setCycle(pricing.cycles[cycleKey] ? cycleKey : 'monthly');
  }

  async function submitRequest() {
    if (!selectedPlan || !supervisor) return;
    if (!startDate) {
      toast('Please select a requested start date.', 'error');
      return;
    }
    // This button is not in a form, so the browser does not check min and max.
    const limits = planStartLimits();
    if (!isInRange(startDate, limits)) {
      toast(`Choose a start date between ${limits.min} and ${limits.max}.`, 'error');
      return;
    }
    setSubmitting(true);
    try {
      await api.requestSupervision({
        planId: selectedPlan.id,
        supervisorId: supervisor.id,
        requestedStartDate: startDate,
        notes,
        billingCycle: cycle,
      });
      toast('Supervision request sent successfully! Awaiting supervisor acceptance.', 'success');
      setTimeout(() => {
        if (onNavigate) onNavigate('my-supervision-plans');
        else goTo('/farmer/my-plans');
      }, 1000);
    } catch (err) {
      console.error('Failed to submit supervision request:', err);
      toast(err.message || 'Failed to submit request.', 'error');
      setSubmitting(false);
    }
  }

  const goBack = () => (onBack ? onBack() : onNavigate ? onNavigate('find-supervisor') : window.history.back());
  const changeSupervisor = () => (onNavigate ? onNavigate('find-supervisor') : goTo('/farmer/supervisors'));

  return (
    <div className={styles.page}>
      <div className={styles.wrapper}>
        <button type="button" className={styles.backLink} onClick={goBack}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Supervisors
        </button>

        <div className={styles.pageHeading}>
          <h1 className={styles.pageTitle}>Choose a Supervision Plan</h1>
          <p className={styles.pageSubtitle}>
            Each supervisor manages up to 3 plans (maximum 3 farmers per plan). Pick an available plan below.
          </p>
        </div>

        <FarmLocationStep onReady={onLocationReady} />

        {locationReady && (loading || (!pricing && !pricingError)) && <div className={styles.stateBox}>Loading supervisor plans and slot availability...</div>}
        {locationReady && !loading && loadError && (
          <div className={styles.stateBoxError}>
            <p>{loadError}</p>
            <button type="button" className={styles.primaryBtn} onClick={changeSupervisor}>
              Browse Supervisors
            </button>
          </div>
        )}

        {locationReady && pricingError && (
          <div className={styles.stateBoxError} role="alert">
            <p>{pricingError}</p>
          </div>
        )}

        {locationReady && !loading && !loadError && pricing && supervisor && (
          <>
            <div className={styles.supervisorHeader}>
              <div className={styles.supervisorHeaderLeft}>
                <div className={styles.supervisorAvatar}>{(supervisor.name || 'S').charAt(0).toUpperCase()}</div>
                <div>
                  <div className={styles.supervisorNameRow}>
                    <h2>{supervisor.name}</h2>
                    <span className={styles.verifiedBadge}>✓ Verified Supervisor</span>
                  </div>
                  <p className={styles.supervisorMeta}>
                    {supervisor.qualification || 'Agricultural Specialist'} • 📍 {supervisor.serviceArea || supervisor.district || 'Regional'}
                  </p>
                </div>
              </div>
              <div className={styles.supervisorHeaderRight}>
                <div className={`${styles.capacityBox} ${supervisor.isFullyBooked ? styles.capacityBoxFull : ''}`}>
                  <span>Total Supervised Capacity</span>
                  <strong>
                    {supervisor.totalFarmersCount || 0} / {supervisor.maxCapacity || 9} Farmers
                  </strong>
                </div>
                <button type="button" className={styles.secondaryBtn} onClick={changeSupervisor}>
                  Change Supervisor
                </button>
              </div>
            </div>

            <div className={styles.farmSizeBanner}>
              <span className={styles.farmSizeIcon}>🌾</span>
              <div>
                <strong>Your Farm Size: {pricing.label}</strong>
                <span>Package costs are multiplied by ×{farmMultiplier} to match your farm area.</span>
              </div>
            </div>

            <div className={styles.plansGrid}>
              {plans.length === 0 && <div className={styles.stateBox}>No supervision plans are currently active for this supervisor.</div>}
              {plans.map((plan) => {
                const capacity = plan.capacity || 3;
                const currentFarmers = plan.currentFarmers || 0;
                const isFull = plan.isFull || currentFarmers >= capacity;
                const availableSlots = plan.availableSlots !== undefined ? plan.availableSlots : Math.max(0, capacity - currentFarmers);
                const services = Array.isArray(plan.services) ? plan.services : plan.services ? [plan.services] : [];
                const crops = Array.isArray(plan.targetCrops) ? plan.targetCrops : plan.targetCrops ? [plan.targetCrops] : [];
                const isSelected = selectedPlan?.id === plan.id;
                const monthly = pkgMonthly(plan);

                return (
                  <div key={plan.id} className={`${styles.planCard} ${isSelected ? styles.planCardSelected : ''} ${isFull ? styles.planCardFull : ''}`}>
                    <div className={styles.planSelectRow}>
                      <button
                        type="button"
                        className={`${styles.selectCircle} ${isSelected ? styles.selectCircleOn : ''}`}
                        onClick={() => selectPlan(plan, 'monthly')}
                        disabled={isFull}
                        aria-label={`Select ${plan.title}`}
                        aria-pressed={isSelected}
                      />
                      <span className={styles.selectLabel}>{isFull ? 'Plan Full' : isSelected ? 'Selected' : 'Select this plan'}</span>
                      <span className={`${styles.capacityBadge} ${isFull ? styles.capacityBadgeFull : ''}`}>
                        {isFull ? '❌ Full (3/3 Farmers)' : `✓ ${availableSlots} of 3 Slots Open`}
                      </span>
                    </div>
                    <h3 className={styles.planTitle}>{plan.title}</h3>
                    <div className={styles.planPriceTag}>
                      ₹{formatCurrency(monthly)} <span>/ month for your farm</span>
                    </div>
                    <p className={styles.planDescription}>{plan.description}</p>
                    <div className={styles.planFeatures}>
                      {services.map((svc) => (
                        <div key={svc} className={styles.featureItem}>
                          <span className={styles.check}>✓</span>
                          <span>{svc}</span>
                        </div>
                      ))}
                    </div>
                    <div className={styles.planMetaBox}>
                      <div><strong>Advice Frequency:</strong> {plan.frequency || 'Weekly Advice'}</div>
                      {plan.visitsPerMonth > 0 && (
                        <div>
                          <strong>Farm visits:</strong> {plan.visitsPerMonth} per month
                        </div>
                      )}
                      <div><strong>Target Crops:</strong> {crops.join(', ') || '—'}</div>
                      {plan.limitations ? <div><strong>Conditions:</strong> {plan.limitations}</div> : null}
                    </div>
                    {!isFull && (
                      <>
                        <div className={styles.billingLabel}>Choose billing cycle</div>
                        <div className={styles.billingOptions}>
                          {Object.entries(pricing.cycles).map(([key, cfg]) => {
                            const total = cycleTotal(plan, key);
                            const perMonth = round2(pkgMonthly(plan) * (1 - cfg.discount));
                            const priceLine = key === 'monthly' ? `₹${formatCurrency(total)}/mo` : key === 'yearly' ? `₹${formatCurrency(total)}/yr` : `₹${formatCurrency(total)}`;
                            const isCycleOn = isSelected && cycle === key;
                            return (
                              <button
                                type="button"
                                key={key}
                                className={`${styles.billingOption} ${isCycleOn ? styles.billingOptionOn : ''}`}
                                onClick={() => selectPlan(plan, key)}
                              >
                                <span className={styles.pbMain}>
                                  <span className={styles.pbName}>{cfg.label}</span>
                                  <span className={styles.pbPrice}>{priceLine}</span>
                                </span>
                                <span className={styles.pbNote}>
                                  {cfg.discount > 0 ? `Save ${Math.round(cfg.discount * 100)}%` : 'No discount'} • ₹{formatCurrency(perMonth)}/mo effective
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    )}
                    {!isFull && !isSelected && (
                      <button type="button" className={styles.pickPlanBtn} onClick={() => selectPlan(plan, 'monthly')}>
                        Select this plan
                      </button>
                    )}
                  </div>
                );
              })}
            </div>

            {selectedPlan && (
              <div className={styles.requestBox}>
                <h3>Submit Your Allocation Request</h3>
                <div className={styles.selectedPlanSummary}>
                  Selected: <strong>{selectedPlan.title}</strong> — ₹{formatCurrency(cycleTotal(selectedPlan, cycle))} ({pricing.cycles[cycle].label})
                </div>
                <div className={styles.requestFields}>
                  <label className={styles.field}>
                    <span>Requested Start Date</span>
                    <input
                      type="date"
                      value={startDate}
                      {...planStartLimits()}
                      onChange={(e) => setStartDate(e.target.value)}
                    />
                  </label>
                  <label className={styles.field}>
                    <span>Notes for the supervisor (optional)</span>
                    <textarea
                      rows={3}
                      value={notes}
                      placeholder="e.g. Wheat on 4 acres, need help with irrigation schedule"
                      onChange={(e) => setNotes(e.target.value)}
                    />
                  </label>
                </div>
                <button type="button" className={styles.primaryBtn} onClick={submitRequest} disabled={submitting}>
                  {submitting ? 'Submitting Request...' : 'Submit Request'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
