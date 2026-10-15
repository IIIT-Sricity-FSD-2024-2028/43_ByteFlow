import { useState, useEffect, useMemo, useCallback } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import DashboardCard from '../../components/DashboardCard/DashboardCard';
import Chart from '../../components/ui/Chart';
import PerformanceScoreCard from './components/PerformanceScoreCard';
import OverviewCard from './components/OverviewCard';
import ConditionCard from './components/ConditionCard';
import IssuesList from './components/IssuesList';
import RecommendationsList from './components/RecommendationsList';

import './ReportAnalytics.css';

const NA = 'No data yet';
const API_BASE = window.BYTEFLOW_API_BASE || window.__API_BASE__ || '/api';

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': localStorage.getItem('userRole') || 'Farmer',
      'x-user-id': localStorage.getItem('userId') || '',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data ?? payload;
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function calculateDaysAge(sowingDateStr) {
  if (!sowingDateStr) return null;
  const sowingDate = new Date(sowingDateStr);
  if (isNaN(sowingDate.getTime())) return null;
  const today = new Date();
  const diffDays = Math.ceil(Math.abs(today - sowingDate) / (1000 * 60 * 60 * 24));
  return diffDays;
}

function growthStageFromDays(days) {
  if (days < 20) return 'Germination Stage';
  if (days < 50) return 'Vegetative Stage';
  if (days < 90) return 'Flowering Stage';
  return 'Ripening Stage';
}

export default function ReportAnalytics({ onNavigate }) {
  const [state, setState] = useState('loading');
  const [reportData, setReportData] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const handleBack = useCallback(() => {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.href = '../farmer-dashboard/index.html';
    }
  }, [onNavigate]);

  // useCallback with [] keeps this identity stable — an unmemoized function in
  // the effect deps below re-entered the effect after every render and hammered
  // /analytics/report (403 -> loading -> retry -> 429 loop, stuck on "Loading").
  const loadAnalyticsData = useCallback(async () => {
    setState('loading');
    setErrorMessage('');

    try {
      const report = await apiRequest('/analytics/report');
      
      const crops = report.crops || [];
      const tasks = report.tasks || [];
      const resources = report.resources || [];
      const issues = report.issues || [];
      const inspections = report.inspections || [];
      const suggestions = report.suggestions || [];
      const financeSummary = report.financeSummary || null;
      const kpis = report.kpis || {};

      if (crops.length === 0 && issues.length === 0 && tasks.length === 0 && resources.length === 0 && !financeSummary) {
        setState('noData');
        return;
      }

      setReportData({ crops, tasks, resources, issues, inspections, suggestions, financeSummary, kpis });
      setState('content');
    } catch (error) {
      console.error('Failed to load agriculture report:', error);
      setErrorMessage(error.message || 'Unable to load agriculture report from backend service.');
      setState('error');
    }
  }, []);

  const handleRetry = useCallback(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  useEffect(() => {
    loadAnalyticsData();
  }, [loadAnalyticsData]);

  // Memoized computed data
  const computedData = useMemo(() => {
    if (!reportData) return null;

    const { crops, resources, financeSummary, kpis, issues } = reportData;

    // Overall Performance Score
    const avgHealth = kpis.avgCropHealth != null ? kpis.avgCropHealth : 0;
    const cropHealthScore = avgHealth;

    let expYield = 0;
    let actYield = 0;
    (crops || []).forEach(c => {
      expYield += parseFloat(c.expectedYield) || 0;
      actYield += parseFloat(c.actualYield) || 0;
    });
    const yieldPerfScore = (expYield > 0 && actYield > 0)
      ? Math.min(100, Math.round((actYield / expYield) * 80))
      : 0;

    const lowStock = kpis.lowStockResources || 0;
    const resourceEffScore = Math.max(0, 90 - (lowStock * 5));

    let profitabilityScore = 0;
    if (financeSummary && financeSummary.revenue > 0) {
      const margin = kpis.profitMargin != null ? kpis.profitMargin : 0;
      profitabilityScore = Math.min(100, Math.round(margin * 1.6));
    }

    const waterEff = 0;

    const overallScore = Math.round(
      (cropHealthScore * 0.25) +
      (yieldPerfScore * 0.25) +
      (waterEff * 0.20) +
      (resourceEffScore * 0.15) +
      (profitabilityScore * 0.15)
    );

    let statusText = 'GOOD';
    if (crops.length === 0 && !financeSummary) statusText = 'NO DATA';
    else if (overallScore >= 85) statusText = 'EXCELLENT';
    else if (overallScore < 70) statusText = 'NEEDS ATTENTION';

    const scoreMetrics = [
      { label: 'Crop Health', value: avgHealth != null ? `${avgHealth}%` : NA, percentage: avgHealth || 0 },
      { label: 'Yield Performance', value: yieldPerfScore ? `${yieldPerfScore}%` : NA, percentage: yieldPerfScore },
      { label: 'Water Efficiency', value: '—', percentage: 0 },
      { label: 'Resource Efficiency', value: `${resourceEffScore}%`, percentage: resourceEffScore },
      { label: 'Profitability', value: profitabilityScore ? `${profitabilityScore}%` : NA, percentage: profitabilityScore },
    ];

    // Overview Boxes
    const harvestedCrop = (crops || []).find(c => (c.status || '').toLowerCase() === 'harvested') || (crops || [])[0];
    let lastHarvest = { crop: NA, date: NA, totalYield: NA, yieldPerAcre: NA, quality: '—' };
    if (harvestedCrop) {
      const totalYield = parseFloat(harvestedCrop.actualYield) || parseFloat(harvestedCrop.expectedYield) || 0;
      const area = parseFloat(harvestedCrop.area) || 0;
      const ypa = area > 0 ? (totalYield / area).toFixed(1) : '0';
      lastHarvest = {
        crop: harvestedCrop.name || harvestedCrop.cropName || NA,
        date: harvestedCrop.harvestDate ? `Harvested: ${formatDate(harvestedCrop.harvestDate)}` : NA,
        totalYield: totalYield ? `${totalYield} Quintals` : NA,
        yieldPerAcre: `${ypa} Q/acre`,
        quality: harvestedCrop.quality || '—',
      };
    }

    const currentCrop = (crops || []).find(c => ['growing', 'planned'].includes((c.status || '').toLowerCase())) || (crops || [])[0];
    let currentCropData = { name: NA, stage: '—', age: '—', area: NA, health: NA };
    if (currentCrop) {
      const sowing = currentCrop.sowingDate || currentCrop.plantingDate;
      const daysAge = sowing ? calculateDaysAge(sowing) : null;
      const health = currentCrop.health != null ? currentCrop.health : null;
      currentCropData = {
        name: currentCrop.name || currentCrop.cropName || NA,
        stage: currentCrop.growthStage || (daysAge != null ? growthStageFromDays(daysAge) : '—'),
        age: daysAge != null ? `${daysAge} Days` : '—',
        area: currentCrop.area ? `${currentCrop.area} Acres` : NA,
        health: health != null ? `${health}%` : NA,
      };
    }

    let expTotal = 0;
    let actTotal = 0;
    let expArea = 0;
    (crops || []).forEach(c => {
      expTotal += parseFloat(c.expectedYield) || 0;
      actTotal += parseFloat(c.actualYield) || 0;
      expArea += parseFloat(c.area) || 0;
    });
    const expYpa = expArea > 0 ? (expTotal / expArea) : 0;
    const actYpa = expArea > 0 ? (actTotal / expArea) : 0;
    const diff = (actYpa - expYpa);
    const perf = expYpa > 0 ? ((actYpa - expYpa) / expYpa) * 100 : 0;

    const yieldPerfBadge = perf ? `${perf >= 0 ? '+' : ''}${perf.toFixed(1)}%` : NA;
    const yieldPerfSummary = perf ? (perf >= 0 ? 'Above Expected' : 'Below Target') : NA;

    // Resource Usage
    const resList = resources || [];
    let fertilizerQty = 0;
    let pesticideQty = 0;
    let seedsQty = 0;
    resList.forEach(r => {
      const type = (r.type || '').toLowerCase();
      const qty = parseFloat(r.quantity) || 0;
      if (type.includes('fertilizer')) fertilizerQty += qty;
      else if (type.includes('pesticide')) pesticideQty += qty;
      else if (type.includes('seed')) seedsQty += qty;
    });

    // Financial Summary
    const revenue = financeSummary ? (financeSummary.revenue || 0) : 0;
    const totalExpenses = kpis.totalExpenses || 0;
    const netProfit = kpis.netIncome || 0;
    const margin = kpis.profitMargin != null ? kpis.profitMargin : null;

    // Crop Condition
    const healthEl = avgHealth != null ? `${avgHealth}% — ${avgHealth >= 80 ? 'Healthy' : 'Moderate'}` : NA;
    const healthBadge = avgHealth != null ? (avgHealth >= 80 ? 'badge-green' : 'badge-yellow') : '';

    const pestIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('pest') && (i.status || '').toLowerCase() !== 'resolved');
    const diseaseIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('disease') && (i.status || '').toLowerCase() !== 'resolved');
    
    const pestLevel = pestIssues.length > 0 ? 'Medium' : 'Low';
    const pestRisk = issues.length ? pestLevel : NA;
    const pestBadge = issues.length ? (pestLevel === 'Low' ? 'badge-green' : 'badge-yellow') : '';
    
    const diseaseLevel = diseaseIssues.length > 0 ? 'Medium' : 'Low';
    const diseaseRisk = issues.length ? diseaseLevel : NA;
    const diseaseBadge = issues.length ? (diseaseLevel === 'Low' ? 'badge-green' : 'badge-yellow') : '';

    // Chart Data
    const labelled = (crops || []).filter(c => parseFloat(c.expectedYield) || parseFloat(c.actualYield));
    const yieldChartData = {
      labels: labelled.length ? labelled.map(c => c.name || c.cropName || 'Crop') : ['No Data'],
      datasets: [
        {
          label: 'Expected Yield (Q/acre)',
          data: labelled.length ? labelled.map(c => parseFloat(c.expectedYield) || 0) : [0],
          backgroundColor: 'rgba(75, 85, 99, 0.4)',
          borderColor: '#4B5563',
          borderWidth: 1,
          borderRadius: 6,
        },
        {
          label: 'Actual Yield (Q/acre)',
          data: labelled.length ? labelled.map(c => parseFloat(c.actualYield) || 0) : [0],
          backgroundColor: 'rgba(38, 98, 16, 0.8)',
          borderColor: '#266210',
          borderWidth: 1,
          borderRadius: 6,
        }
      ]
    };

    let fertilizerQtyC = 0, pesticideQtyC = 0, seedsQtyC = 0, waterQtyC = 0;
    (resources || []).forEach(r => {
      const type = (r.type || '').toLowerCase();
      const qty = parseFloat(r.quantity) || 0;
      if (type.includes('fertilizer')) fertilizerQtyC += qty;
      else if (type.includes('pesticide')) pesticideQtyC += qty;
      else if (type.includes('seed')) seedsQtyC += qty;
      else if (type.includes('water')) waterQtyC += qty;
    });
    const hasResourceData = fertilizerQtyC || pesticideQtyC || seedsQtyC || waterQtyC;
    const resourceChartData = {
      labels: hasResourceData ? ['Fertilizer (kg)', 'Pesticides (L)', 'Seeds (kg)', 'Water (kL)'] : ['No Data'],
      datasets: [{
        data: hasResourceData ? [fertilizerQtyC, pesticideQtyC, seedsQtyC, waterQtyC] : [1],
        backgroundColor: hasResourceData
          ? ['#266210', '#D97706', '#2563EB', '#06B6D4']
          : ['#E2E8F0'],
        borderWidth: 2,
        borderColor: '#FFFFFF'
      }]
    };

    const withHealth = (crops || []).filter(c => c.health != null);
    const healthTrendChartData = {
      labels: withHealth.length ? withHealth.map(c => c.name || c.cropName || 'Crop') : ['No Data'],
      datasets: [{
        label: 'Crop Health (%)',
        data: withHealth.length ? withHealth.map(c => c.health) : [0],
        borderColor: '#266210',
        backgroundColor: 'rgba(38, 98, 16, 0.1)',
        fill: true,
        tension: 0.3,
        pointBackgroundColor: '#266210',
        pointRadius: 4
      }]
    };

    return {
      overallScore: crops.length || financeSummary ? overallScore : null,
      statusText,
      scoreMetrics,
      lastHarvest,
      currentCrop: currentCropData,
      yield: {
        expected: expYpa ? `${expYpa.toFixed(1)} q/acre` : NA,
        actual: actYpa ? `${actYpa.toFixed(1)} q/acre` : NA,
        diff: diff ? `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} q/acre` : NA,
        badge: yieldPerfBadge,
        summary: yieldPerfSummary,
      },
      water: { total: '—', expected: '—', savings: '—', efficiency: '—' },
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
      },
      conditions: [
        { icon: '🌿', label: 'Crop Health', status: healthEl, badgeClass: healthBadge },
        { icon: '💧', label: 'Soil Moisture', status: '—', badgeClass: '' },
        { icon: '🐛', label: 'Pest Risk', status: pestRisk, badgeClass: pestBadge },
        { icon: '🦠', label: 'Disease Risk', status: diseaseRisk, badgeClass: diseaseBadge },
        { icon: '🚰', label: 'Water Req.', status: 'Normal', badgeClass: 'badge-blue' },
        { icon: '🧪', label: 'Nutrients', status: 'Good', badgeClass: 'badge-green' },
      ],
      issues,
      recommendations: (() => {
        let recs = [];
        if (Array.isArray(reportData.inspections)) {
          reportData.inspections.forEach(insp => {
            if (insp.recommendations) {
              recs.push({
                title: 'Inspection Advisory',
                desc: insp.recommendations,
                source: `Supervisor: ${insp.inspectorName || 'Field Inspector'}`,
              });
            }
          });
        }
        if (Array.isArray(reportData.suggestions)) {
          reportData.suggestions.forEach(sug => {
            if (sug.message || sug.subject) {
              recs.push({
                title: sug.subject || 'Supervisor Suggestion',
                desc: sug.message,
                source: 'Supervisor Direct Advisory',
              });
            }
          });
        }
        return recs;
      })(),
      yieldChartData,
      resourceChartData,
      healthTrendChartData,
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
                  🌾 Agriculture Report & Analytics
                  <span className="read-only-badge">DISPLAY ONLY</span>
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

  if (state === 'error') {
    return (
      <div className="report-analytics-page">
        <header className="page-header">
          <div className="page-header-content">
            <div className="header-left">
              <BackButton onClick={handleBack} />
              <div className="header-title-group">
                <h1 className="page-title">
                  🌾 Agriculture Report & Analytics
                  <span className="read-only-badge">DISPLAY ONLY</span>
                </h1>
                <p className="page-subtitle">Real-time display dashboard powered by Supervisor data and farm analytics</p>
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
                  🌾 Agriculture Report & Analytics
                  <span className="read-only-badge">DISPLAY ONLY</span>
                </h1>
                <p className="page-subtitle">Real-time display dashboard powered by Supervisor data and farm analytics</p>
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
            <h3 className="state-title">No agriculture report available.</h3>
            <p className="state-desc">No crop or harvest records were found in the system.</p>
          </div>
        </div>
      </div>
    );
  }

  const {
    overallScore,
    statusText,
    scoreMetrics,
    lastHarvest,
    currentCrop,
    yield: yieldData,
    water,
    resources,
    finance,
    conditions,
    issues,
    recommendations,
    yieldChartData,
    resourceChartData,
    healthTrendChartData,
  } = computedData;

  const chartOptions = {
    plugins: {
      legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } }
    },
    scales: {
      y: { beginAtZero: true, grid: { color: '#E2E8F0' } },
      x: { grid: { display: false } }
    }
  };

  return (
    <div className="report-analytics-page">
      <header className="page-header">
        <div className="page-header-content">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">
                🌾 Agriculture Report & Analytics
                <span className="read-only-badge">DISPLAY ONLY</span>
              </h1>
              <p className="page-subtitle">Real-time display dashboard powered by Supervisor data and farm analytics</p>
            </div>
          </div>
        </div>
      </header>

      <div className="analytics-container">
        <div id="dashboardContent" className="dashboard-content">
          {/* 1. Overall Agriculture Performance Score Box */}
          <PerformanceScoreCard
            overallScore={overallScore}
            statusText={statusText}
            metrics={scoreMetrics}
          />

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
                  { name: 'Cultivation Cost:', value: finance.cost },
                  { name: 'Total Revenue:', value: finance.revenue },
                  { name: 'Financial Status:', value: 'Profitable', className: 'text-success' },
                ]}
                metricValueClasses={{ 'Financial Status:': 'text-success' }}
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

          {/* 4. Analytics / Charts */}
          <DashboardCard
            title={
              <>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="18" y1="20" x2="18" y2="10" />
                  <line x1="12" y1="20" x2="12" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="14" />
                </svg>
                Crop & Resource Analytics
              </>
            }
            className="charts-section"
          >
            <div className="charts-grid">
              <div className="chart-card">
                <div className="chart-header">
                  <span className="chart-title">Yield Comparison (Q/acre)</span>
                </div>
                <div className="chart-canvas-wrap">
                  <Chart type="bar" data={yieldChartData} options={chartOptions} />
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <span className="chart-title">Resource Consumption</span>
                </div>
                <div className="chart-canvas-wrap">
                  <Chart type="doughnut" data={resourceChartData} options={{
                    plugins: { legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } } },
                    cutout: '65%'
                  }} />
                </div>
              </div>

              <div className="chart-card">
                <div className="chart-header">
                  <span className="chart-title">Crop Health Trend</span>
                </div>
                <div className="chart-canvas-wrap">
                  <Chart type="line" data={healthTrendChartData} options={{
                    plugins: { legend: { display: false } },
                    scales: {
                      y: { min: 0, max: 100, grid: { color: '#E2E8F0' } },
                      x: { grid: { display: false } }
                    }
                  }} />
                </div>
              </div>
            </div>
          </DashboardCard>

          {/* 5. Bottom Section (Issues & Recommendations) */}
          <div className="bottom-grid">
            <DashboardCard
              title={
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#DC2626" strokeWidth="2">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  ⚠️ Crop Issues
                </>
              }
              className="issues-section"
            >
              <IssuesList issues={issues} />
            </DashboardCard>

            <DashboardCard
              title={
                <>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#16A34A" strokeWidth="2">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 16v-4" />
                    <path d="M12 8h.01" />
                  </svg>
                  💡 Recommendations
                </>
              }
              className="recommendations-section"
            >
              <RecommendationsList recommendations={recommendations} />
            </DashboardCard>
          </div>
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