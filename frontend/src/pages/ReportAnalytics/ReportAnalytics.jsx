import { useState, useEffect, useMemo, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import DashboardCard from '../../components/DashboardCard/DashboardCard';
import api from '../../services/apiClient';
import { onSocket } from '../../services/socket';
import OverviewCard from './components/OverviewCard';
import ConditionCard from './components/ConditionCard';

import './ReportAnalytics.css';
import { goTo } from '../../services/navigation';

const NA = 'No data yet';

// Backend onboarding state -> existing farmer route. The analytics API is
// guarded by FarmerOnboardingGuard, so a locked farmer must be sent to the
// exact step they are missing instead of a generic failure.
const LOCK_ACTIONS = {
  profile_incomplete: { view: 'settings', label: 'Complete Your Profile' },
  no_supervisor: { view: 'find-supervisor', label: 'Choose a Supervisor' },
  request_pending: { view: 'my-supervision-plans', label: 'View Supervision Requests' },
  payment_pending: { view: 'payment', label: 'Complete Payment' },
};

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getReportField(message, label) {
  const line = String(message || '').split('\n').find((item) => item.startsWith(`${label}:`));
  return line ? line.slice(label.length + 1).trim() || NA : NA;
}

function calculateDaysAge(sowingDateStr) {
  if (!sowingDateStr) return null;
  const sowingDate = new Date(sowingDateStr);
  if (isNaN(sowingDate.getTime())) return null;
  const today = new Date();
  const diffDays = Math.ceil(Math.abs(today - sowingDate) / (1000 * 60 * 60 * 24));
  return diffDays;
}

export default function ReportAnalytics({ onNavigate }) {
  const [state, setState] = useState('loading');
  const [reportData, setReportData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [lockInfo, setLockInfo] = useState(null);
  const [toast, setToast] = useState(null);
  const [requestingReport, setRequestingReport] = useState(false);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      goTo('/farmer/dashboard');
    }
  }, [onNavigate]);

  // useCallback with [] keeps this identity stable — an unmemoized function in
  // the effect deps below re-entered the effect after every render and hammered
  // /analytics/report (403 -> loading -> retry -> 429 loop, stuck on "Loading").
  const loadAnalyticsData = useCallback(async () => {
    setState('loading');
    setErrorMessage('');

    try {
      const report = await api.getAnalyticsReport();

      const crops = report.crops || [];
      const tasks = report.tasks || [];
      const resources = report.resources || [];
      const issues = report.issues || [];
      const inspections = report.inspections || [];
      const suggestions = report.suggestions || [];
      const financeSummary = report.financeSummary || null;
      const kpis = report.kpis || {};

      const hasFinance = !!(
        financeSummary
        && ((financeSummary.revenue || 0) > 0
          || Object.values(financeSummary.expenses || {}).some((v) => (Number(v) || 0) > 0))
      );
      if (
        crops.length === 0
        && issues.length === 0
        && tasks.length === 0
        && resources.length === 0
        && !hasFinance
      ) {
        setState('noData');
        return;
      }

      setReportData({ crops, tasks, resources, issues, inspections, suggestions, financeSummary, kpis });
      setState('content');
    } catch (error) {
      console.error('Failed to load agriculture report:', error);

      // 403 = the backend FarmerOnboardingGuard blocked the call. Ask the
      // existing onboarding-status endpoint which step is missing and route the
      // farmer there, instead of blaming a generic load failure.
      if (error.status === 403) {
        let info = { state: 'locked', message: error.message };
        try {
          const onboarding = await api.getFarmerProfileStatus();
          if (onboarding) {
            info = {
              state: onboarding.state || 'locked',
              message: onboarding.message || error.message,
            };
          }
        } catch {
          // Keep the 403 message when the onboarding status cannot be read.
        }
        setLockInfo(info);
        setState('locked');
        return;
      }

      // 401 is already handled by the shared session logic in apiClient.
      if (error.status === 401) {
        setErrorMessage('Your session expired. Please log in again.');
        setState('error');
        return;
      }

      setErrorMessage(error.message || 'Unable to load agriculture report from backend service.');
      setState('error');
    }
  }, []);

  const handleRetry = useCallback(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  const handleRequestLatestReport = async () => {
    if (requestingReport) return;
    setRequestingReport(true);
    try {
      const currentCrop = reportData?.crops?.find((crop) => ['growing', 'planned', 'sown', 'ready'].includes(String(crop.status || '').toLowerCase()));
      await api.requestLatestCropReport(currentCrop?.id);
      showToast('Your supervisor has been asked to prepare the latest report.');
    } catch (error) {
      showToast(error.message || 'Could not send the report request.', 'error');
    } finally {
      setRequestingReport(false);
    }
  };

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  useEffect(() => {
    const refreshReport = () => loadAnalyticsData();
    const unsubscribe = onSocket('suggestions:change', refreshReport);
    window.addEventListener('focus', refreshReport);
    return () => {
      unsubscribe();
      window.removeEventListener('focus', refreshReport);
    };
  }, [loadAnalyticsData]);

  // Memoized computed data
  const computedData = useMemo(() => {
    if (!reportData) return null;

    const { crops, resources, financeSummary, kpis, issues, inspections = [] } = reportData;
    const harvestedCrops = (crops || []).filter(c =>
      ['harvested', 'completed'].includes(String(c.status || '').toLowerCase()) && Number(c.actualYield) > 0,
    );
    const currentCrop = (crops || []).find(c => ['growing', 'planned', 'sown', 'ready'].includes(String(c.status || '').toLowerCase()));
    const latestInspectionReport = inspections
      .filter((item) => ['completed', 'submitted'].includes(String(item.status || '').toLowerCase()))
      .sort((a, b) => new Date(b.submittedAt || b.inspectionDate || b.updatedAt || b.createdAt) - new Date(a.submittedAt || a.inspectionDate || a.updatedAt || a.createdAt))[0];
    const latestRecommendationReport = (reportData.suggestions || [])
      .filter((item) => item.subject === 'Supervisor crop report and next-season plan')
      .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))[0];
    const inspectionReportDate = latestInspectionReport?.submittedAt || latestInspectionReport?.inspectionDate || latestInspectionReport?.updatedAt || latestInspectionReport?.createdAt;
    const supervisorReportDate = latestRecommendationReport?.updatedAt || latestRecommendationReport?.createdAt;
    const latestSupervisorReport = supervisorReportDate && (!inspectionReportDate || new Date(supervisorReportDate) > new Date(inspectionReportDate))
      ? latestRecommendationReport
      : latestInspectionReport;

    const currentHealth = Number(currentCrop?.health);
    const avgHealth = Number.isFinite(currentHealth) && currentHealth > 0 ? currentHealth : null;
    const hasFinancialData = Number(financeSummary?.revenue) > 0 || Number(kpis.totalExpenses) > 0;
    const hasCompletedCrop = (crops || []).some((crop) =>
      ['harvested', 'completed'].includes(String(crop.status || '').toLowerCase()),
    );
    const recommendedNextCrop = getReportField(latestRecommendationReport?.message, 'Next-season crop');
    const predictedInvestmentRaw = getReportField(latestRecommendationReport?.message, 'Maximum investment');
    const predictedInvestmentAmount = Number(String(predictedInvestmentRaw).replace(/[^\d.]/g, ''));
    const predictedInvestment = predictedInvestmentRaw !== NA && Number.isFinite(predictedInvestmentAmount)
      ? `₹${predictedInvestmentAmount.toLocaleString('en-IN')}`
      : NA;
    const nextSeasonPlan = {
      visible: hasCompletedCrop,
      crop: recommendedNextCrop,
      investment: predictedInvestment,
      plan: getReportField(latestRecommendationReport?.message, 'Future plan'),
      available: hasCompletedCrop && recommendedNextCrop !== NA && predictedInvestment !== NA,
    };

    // Overview Boxes
    const harvestedCrop = [...harvestedCrops]
      .sort((a, b) => new Date(b.harvestDate || b.updatedAt || b.createdAt) - new Date(a.harvestDate || a.updatedAt || a.createdAt))[0];
    let lastHarvest = { crop: NA, date: NA, totalYield: NA, yieldPerAcre: NA, quality: NA };
    if (harvestedCrop) {
      const totalYield = parseFloat(harvestedCrop.actualYield) || 0;
      const area = parseFloat(harvestedCrop.area) || 0;
      const ypa = area > 0 ? (totalYield / area).toFixed(1) : '0';
      lastHarvest = {
        crop: harvestedCrop.name || harvestedCrop.cropName || NA,
        date: harvestedCrop.harvestDate ? `Harvested: ${formatDate(harvestedCrop.harvestDate)}` : NA,
        totalYield: totalYield ? `${totalYield} Quintals` : NA,
        yieldPerAcre: `${ypa} Q/acre`,
        quality: harvestedCrop.quality || NA,
      };
    }

    let currentCropData = { name: NA, stage: NA, age: NA, area: NA, health: NA };
    if (currentCrop) {
      const sowing = currentCrop.sowingDate || currentCrop.plantingDate;
      const daysAge = sowing ? calculateDaysAge(sowing) : null;
      const health = Number(currentCrop.health) > 0 ? currentCrop.health : null;
      currentCropData = {
        name: currentCrop.name || currentCrop.cropName || NA,
        stage: currentCrop.growthStage || NA,
        age: daysAge != null ? `${daysAge} Days` : NA,
        area: currentCrop.area ? `${currentCrop.area} Acres` : NA,
        health: health != null ? `${health}%` : NA,
      };
    }

    let expTotal = 0;
    let actTotal = 0;
    let expArea = 0;
    harvestedCrops.forEach(c => {
      expTotal += parseFloat(c.expectedYield) || 0;
      actTotal += parseFloat(c.actualYield) || 0;
      expArea += parseFloat(c.area) || 0;
    });
    const expYpa = expArea > 0 ? (expTotal / expArea) : 0;
    const actYpa = expArea > 0 ? (actTotal / expArea) : 0;
    const diff = (actYpa - expYpa);
    const perf = expYpa > 0 ? ((actYpa - expYpa) / expYpa) * 100 : 0;

    const yieldPerfBadge = expYpa > 0 ? `${perf >= 0 ? '+' : ''}${perf.toFixed(1)}%` : NA;
    const yieldPerfSummary = expYpa > 0 ? (perf >= 0 ? 'At or Above Expected' : 'Below Target') : NA;

    // Resource Usage
    const resList = resources || [];
    let fertilizerQty = 0;
    let pesticideQty = 0;
    let seedsQty = 0;
    let waterQty = 0;
    let waterUnit = '';
    resList.forEach(r => {
      const type = (r.type || '').toLowerCase();
      const qty = parseFloat(r.quantity) || 0;
      if (type.includes('fertilizer')) fertilizerQty += qty;
      else if (type.includes('pesticide')) pesticideQty += qty;
      else if (type.includes('seed')) seedsQty += qty;
      else if (type.includes('water')) {
        waterQty += qty;
        if (!waterUnit && r.unit) waterUnit = r.unit;
      }
    });

    // Financial Summary
    const revenue = financeSummary ? (financeSummary.revenue || 0) : 0;
    const totalExpenses = kpis.totalExpenses || 0;
    const netProfit = kpis.netIncome || 0;
    const margin = kpis.profitMargin != null ? kpis.profitMargin : null;

    const financialStatus = hasFinancialData
      ? (netProfit > 0 ? 'Profitable' : netProfit < 0 ? 'Loss' : 'Break-even')
      : NA;
    const financialStatusClass = financialStatus === 'Profitable' ? 'text-success' : '';

    // Crop Condition
    const supervisorHealth = getReportField(latestRecommendationReport?.message, 'Crop health');
    const healthEl = supervisorHealth !== NA
      ? supervisorHealth
      : avgHealth != null ? `${avgHealth}% — ${avgHealth >= 80 ? 'Healthy' : 'Moderate'}` : NA;
    const healthBadge = avgHealth != null ? (avgHealth >= 80 ? 'badge-green' : 'badge-yellow') : '';

    const pestIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('pest') && (i.status || '').toLowerCase() !== 'resolved');
    const diseaseIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('disease') && (i.status || '').toLowerCase() !== 'resolved');

    const supervisorPestSigns = getReportField(latestRecommendationReport?.message, 'Pest signs');
    const pestLevel = supervisorPestSigns !== NA ? supervisorPestSigns : pestIssues.length > 0 ? 'Reported' : NA;
    const pestRisk = pestLevel;
    const pestBadge = pestIssues.length || (supervisorPestSigns !== NA && !/no signs|none|clear/i.test(supervisorPestSigns)) ? 'badge-yellow' : '';

    const supervisorDiseaseSigns = getReportField(latestRecommendationReport?.message, 'Disease signs');
    const diseaseLevel = supervisorDiseaseSigns !== NA ? supervisorDiseaseSigns : diseaseIssues.length > 0 ? 'Reported' : NA;
    const diseaseRisk = diseaseLevel;
    const diseaseBadge = diseaseIssues.length || (supervisorDiseaseSigns !== NA && !/no signs|none|clear/i.test(supervisorDiseaseSigns)) ? 'badge-yellow' : '';

    return {
      lastHarvest,
      currentCrop: currentCropData,
      yield: {
        expected: expYpa ? `${expYpa.toFixed(1)} q/acre` : NA,
        actual: actYpa ? `${actYpa.toFixed(1)} q/acre` : NA,
        diff: diff ? `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} q/acre` : NA,
        badge: yieldPerfBadge,
        summary: yieldPerfSummary,
      },
      water: {
        total: waterQty ? `${waterQty} ${waterUnit || ''}`.trim() : NA,
        expected: NA,
        savings: NA,
        efficiency: NA,
      },
      resources: {
        fertilizer: fertilizerQty ? `${fertilizerQty} kg` : NA,
        pesticide: pesticideQty ? `${pesticideQty} Liters` : NA,
        seeds: seedsQty ? `${seedsQty} kg` : NA,
        total: (fertilizerQty || seedsQty || pesticideQty) ? `${fertilizerQty + seedsQty} kg / ${pesticideQty} L` : NA,
      },
      finance: {
        cost: totalExpenses ? `₹${totalExpenses.toLocaleString('en-IN')}` : NA,
        revenue: revenue ? `₹${revenue.toLocaleString('en-IN')}` : NA,
        profit: netProfit ? `₹${netProfit.toLocaleString('en-IN')}` : NA,
        margin: margin != null ? `Profit Margin: ${margin}%` : NA,
        status: financialStatus,
        statusClass: financialStatusClass,
      },
      conditions: [
        { icon: '🌿', label: 'Crop Health', status: healthEl, badgeClass: healthBadge },
        { icon: '🌾', label: 'Land / Soil', status: getReportField(latestRecommendationReport?.message, 'Land condition') !== NA ? getReportField(latestRecommendationReport?.message, 'Land condition') : (currentCrop?.soilType || NA), badgeClass: '' },
        { icon: '🐛', label: 'Pest Risk', status: pestRisk, badgeClass: pestBadge },
        { icon: '🦠', label: 'Disease Risk', status: diseaseRisk, badgeClass: diseaseBadge },
        { icon: '💧', label: 'Water / Irrigation', status: getReportField(latestRecommendationReport?.message, 'Water condition') !== NA ? getReportField(latestRecommendationReport?.message, 'Water condition') : (currentCrop?.waterCondition || currentCrop?.irrigationType || NA), badgeClass: '' },
        { icon: '🌦️', label: 'Season Weather', status: getReportField(latestRecommendationReport?.message, 'Season weather') !== NA ? getReportField(latestRecommendationReport?.message, 'Season weather') : (latestInspectionReport?.weather || NA), badgeClass: '' },
      ],
      lastReportGeneratedAt: latestSupervisorReport?.updatedAt || latestSupervisorReport?.createdAt || latestSupervisorReport?.submittedAt || latestSupervisorReport?.inspectionDate || null,
      initialInvestment: Number(currentCrop?.estimatedBudget) || 0,
      nextSeasonPlan,
    };
  }, [reportData]);

  if (state === 'loading') {
    return (
      <div className="report-analytics-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleBack} />
              <div className="header-title-group">
                <h1 className="page-title">
                  Agriculture Report & Analytics

                </h1>

              </div>
            </div>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <div className="spinner" />
            <h3 className="state-title">Loading agriculture report...</h3>
            <p className="state-desc">Fetching live crop, harvest, resource, and financial analytics from existing APIs...</p>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'locked') {
    const action = LOCK_ACTIONS[lockInfo?.state];
    return (
      <div className="report-analytics-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleBack} />
              <div className="header-title-group">
                <h1 className="page-title">
                  Agriculture Report & Analytics
                </h1>
              </div>
            </div>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#D97706" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <h3 className="state-title">Analytics locked</h3>
            <p className="state-desc">
              {lockInfo?.message || 'Complete your farmer onboarding to view analytics.'}
            </p>
            {action && onNavigate && (
              <button className="retry-btn" onClick={() => onNavigate(action.view)}>
                {action.label}
              </button>
            )}
            <button className="retry-btn" onClick={handleRetry}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'error') {
    return (
      <div className="report-analytics-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleBack} />
              <div className="header-title-group">
                <h1 className="page-title">
                  Agriculture Report & Analytics

                </h1>

              </div>
            </div>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
              <line x1="12" y1="9" x2="12" y2="13" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            <h3 className="state-title">Unable to load agriculture report.</h3>
            <p className="state-desc">{errorMessage}</p>
            <button className="retry-btn" onClick={handleRetry}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (state === 'noData') {
    return (
      <div className="report-analytics-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleBack} />
              <div className="header-title-group">
                <h1 className="page-title">
                   Agriculture Report & Analytics

                </h1>

              </div>
            </div>
          </div>
        </header>
        <div className="analytics-container">
          <div className="state-container">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="#64748B" strokeWidth="1.5">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" />
              <line x1="16" y1="17" x2="8" y2="17" />
            </svg>
            <h3 className="state-title">No agriculture report available yet.</h3>
            <p className="state-desc">You have no crop, resource, or financial records yet. Analytics will appear once you add farm data.</p>
            <button className="retry-btn" onClick={handleRetry}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M23 4v6h-6M1 20v-6h6" />
                <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
              </svg>
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  const {
    lastHarvest,
    currentCrop,
    yield: yieldData,
    water,
    resources,
    finance,
    conditions,
    nextSeasonPlan,
    lastReportGeneratedAt,
    initialInvestment,
  } = computedData;

  return (
    <div className="report-analytics-page">
      <header className="page-header">
        <div className="page-header-content">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">
                Agriculture Report & Analytics
              </h1>
            </div>
          </div>
        </div>
      </header>

      <div className="analytics-container">
        <div id="dashboardContent" className="dashboard-content">
          {/* 2. Overview Boxes (6 Summary Cards) */}
          <DashboardCard
            title={
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="14" y="14" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                </svg>
                Farm Metrics Overview
              </>
            }
            className="overview-section"
          >
            <div className="overview-grid">
              <OverviewCard
                icon="🌾"
                title="Last Harvest"
                primaryValue={lastHarvest.crop}
                subValue={lastHarvest.date}
                metrics={[
                  { name: 'Total Yield:', value: lastHarvest.totalYield },
                  { name: 'Yield / Acre:', value: lastHarvest.yieldPerAcre },
                  { name: 'Crop Quality:', value: lastHarvest.quality, className: 'text-success' },
                ]}
                metricValueClasses={{ 'Crop Quality:': 'text-success' }}
              />

              <OverviewCard
                icon="🌱"
                title="Current Crop"
                primaryValue={currentCrop.name}
                subValue={currentCrop.stage}
                metrics={[
                  { name: 'Crop Age:', value: currentCrop.age },
                  { name: 'Area:', value: currentCrop.area },
                  { name: 'Crop Health:', value: currentCrop.health, className: 'text-success' },
                ]}
                metricValueClasses={{ 'Crop Health:': 'text-success' }}
              />

              <OverviewCard
                icon="📊"
                title="Yield Performance"
                primaryValue={yieldData.badge}
                subValue={yieldData.summary}
                primaryValueClass="text-success"
                metrics={[
                  { name: 'Expected Yield:', value: yieldData.expected },
                  { name: 'Actual Yield:', value: yieldData.actual },
                  { name: 'Difference:', value: yieldData.diff, className: 'text-success' },
                ]}
                metricValueClasses={{ 'Difference:': 'text-success' }}
              />

              <OverviewCard
                icon="💧"
                title="Water Usage"
                primaryValue={water.efficiency}
                subValue="Usage Efficiency"
                metrics={[
                  { name: 'Total Water Used:', value: water.total },
                  { name: 'Expected Usage:', value: water.expected },
                  { name: 'Savings:', value: water.savings, className: 'text-success' },
                ]}
                metricValueClasses={{ 'Savings:': 'text-success' }}
              />

              <OverviewCard
                icon="🧪"
                title="Resource Usage"
                primaryValue={resources.total}
                subValue="Total Inputs Consumed"
                metrics={[
                  { name: 'Fertilizer Used:', value: resources.fertilizer },
                  { name: 'Pesticide Used:', value: resources.pesticide },
                  { name: 'Seeds Used:', value: resources.seeds },
                ]}
              />

              <OverviewCard
                icon="💰"
                title="Financial Summary"
                primaryValue={finance.profit}
                subValue={finance.margin}
                primaryValueClass="text-success"
                metrics={[
                  { name: 'Initial Investment:', value: initialInvestment ? `₹${initialInvestment.toLocaleString('en-IN')}` : NA },
                  { name: 'Spent So Far:', value: finance.cost },
                  { name: 'Cultivation Cost:', value: finance.cost },
                  { name: 'Total Revenue:', value: finance.revenue },
                  { name: 'Financial Status:', value: finance.status },
                ]}
                metricValueClasses={{ 'Financial Status:': finance.statusClass }}
              />
            </div>
          </DashboardCard>

          {/* 3. Current Crop Condition Boxes */}
          <DashboardCard
            title={
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
                </svg>
                🌱 Current Crop Condition
              </>
            }
            className="condition-section"
          >
            <div className="condition-grid">
              {conditions.map((cond, index) => (
                <ConditionCard key={index} {...cond} />
              ))}
            </div>
          </DashboardCard>





          <section className="supervisor-report-request">
            <div>
              <h2>Supervisor crop report</h2>
              <p>Last report generated: {lastReportGeneratedAt ? formatDate(lastReportGeneratedAt) : 'No supervisor report generated yet'}</p>
            </div>
            <button className="retry-btn" onClick={handleRequestLatestReport} disabled={requestingReport}>
              {requestingReport ? 'Sending request…' : 'Ask supervisor for latest report'}
            </button>
          </section>
        </div>
      </div>

      {toast && (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
