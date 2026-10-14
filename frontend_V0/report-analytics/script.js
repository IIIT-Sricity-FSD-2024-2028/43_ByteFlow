/**
 * Agriculture Report & Analytics Dashboard Script
 * --------------------------------------------------
 * READ-ONLY DISPLAY PAGE
 * All figures are sourced from the backend analytics endpoint, which builds
 * the report directly from the database. No values are hard-coded here - when
 * the database has no data for a metric it is shown as "No data yet".
 */

let yieldChartInstance = null;
let resourceChartInstance = null;
let healthTrendChartInstance = null;

document.addEventListener('DOMContentLoaded', function () {
    const retryBtn = document.getElementById('retryBtn');
    if (retryBtn) {
        retryBtn.addEventListener('click', loadAnalyticsData);
    }

    loadAnalyticsData();
});

const NA = 'No data yet';

/**
 * Main data loader - fetches the consolidated DB-built analytics report.
 */
async function loadAnalyticsData() {
    showState('loading');

    try {
        const report = await api.getAnalytics();

        const crops = report.crops || [];
        const tasks = report.tasks || [];
        const resources = report.resources || [];
        const issues = report.issues || [];
        const inspections = report.inspections || [];
        const suggestions = report.suggestions || [];
        const financeSummary = report.financeSummary || null;
        const kpis = report.kpis || {};

        if (crops.length === 0 && issues.length === 0 && tasks.length === 0 && resources.length === 0 && !financeSummary) {
            showState('noData');
            return;
        }

        renderOverallPerformance(kpis, crops, resources, financeSummary);
        renderOverviewBoxes(crops, resources, financeSummary, kpis);
        renderCropCondition(crops, issues, kpis);
        renderCropIssues(issues);
        renderRecommendations(inspections, suggestions);
        renderAnalyticsCharts(crops, resources);

        showState('content');
    } catch (error) {
        console.error('Failed to load agriculture report:', error);
        const errorMsgEl = document.getElementById('errorMessage');
        if (errorMsgEl) {
            errorMsgEl.textContent = error.message || 'Unable to load agriculture report from backend service.';
        }
        showState('error');
    }
}

/**
 * Toggle UI display states (loading, error, noData, content)
 */
function showState(state) {
    const loadingEl = document.getElementById('loadingState');
    const errorEl = document.getElementById('errorState');
    const noDataEl = document.getElementById('noDataState');
    const contentEl = document.getElementById('dashboardContent');

    if (loadingEl) loadingEl.classList.toggle('hidden', state !== 'loading');
    if (errorEl) errorEl.classList.toggle('hidden', state !== 'error');
    if (noDataEl) noDataEl.classList.toggle('hidden', state !== 'noData');
    if (contentEl) contentEl.classList.toggle('hidden', state !== 'content');
}

function setText(id, text) {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
}

function setBar(id, pct) {
    const el = document.getElementById(id);
    if (el) el.style.width = `${Math.max(0, Math.min(100, pct))}%`;
}

/**
 * Section 1: Overall Agriculture Performance Score & Metric Breakdown
 */
function renderOverallPerformance(kpis, crops, resources, finance) {
    const avgHealth = kpis.avgCropHealth != null ? kpis.avgCropHealth : 0;

    const cropHealthScore = avgHealth;

    // Yield performance: actual yield vs expected yield from real crop records.
    let expYield = 0;
    let actYield = 0;
    (crops || []).forEach(c => {
        expYield += parseFloat(c.expectedYield) || 0;
        actYield += parseFloat(c.actualYield) || 0;
    });
    const yieldPerfScore = (expYield > 0 && actYield > 0)
        ? Math.min(100, Math.round((actYield / expYield) * 80))
        : 0;

    // Resource efficiency from real low-stock counts.
    const lowStock = kpis.lowStockResources || 0;
    const resourceEffScore = Math.max(0, 90 - (lowStock * 5));

    // Profitability from real finance summary.
    let profitabilityScore = 0;
    if (finance && finance.revenue > 0) {
        const margin = kpis.profitMargin != null ? kpis.profitMargin : 0;
        profitabilityScore = Math.min(100, Math.round(margin * 1.6));
    }

    // Water efficiency is not stored in the database - left as not available.
    const waterEff = 0;

    const overallScore = Math.round(
        (cropHealthScore * 0.25) +
        (yieldPerfScore * 0.25) +
        (waterEff * 0.20) +
        (resourceEffScore * 0.15) +
        (profitabilityScore * 0.15)
    );

    let statusText = 'GOOD';
    if (crops.length === 0 && !finance) statusText = 'NO DATA';
    else if (overallScore >= 85) statusText = 'EXCELLENT';
    else if (overallScore < 70) statusText = 'NEEDS ATTENTION';

    setText('overallScoreVal', crops.length || finance ? overallScore : '—');
    setText('overallScoreStatus', statusText);

    setText('scoreCropHealth', avgHealth != null ? `${avgHealth}%` : NA);
    setBar('barCropHealth', avgHealth || 0);

    setText('scoreYieldPerf', yieldPerfScore ? `${yieldPerfScore}%` : NA);
    setBar('barYieldPerf', yieldPerfScore);

    setText('scoreWaterEff', '—');
    setBar('barWaterEff', 0);

    setText('scoreResourceEff', `${resourceEffScore}%`);
    setBar('barResourceEff', resourceEffScore);

    setText('scoreProfitability', profitabilityScore ? `${profitabilityScore}%` : NA);
    setBar('barProfitability', profitabilityScore);
}

/**
 * Section 2: Dashboard Overview Boxes
 */
function renderOverviewBoxes(crops, resources, finance, kpis) {
    // --- Last Harvest ---
    const harvestedCrop = (crops || []).find(c => (c.status || '').toLowerCase() === 'harvested') || (crops || [])[0];
    if (harvestedCrop) {
        const totalYield = parseFloat(harvestedCrop.actualYield) || parseFloat(harvestedCrop.expectedYield) || 0;
        const area = parseFloat(harvestedCrop.area) || 0;
        const ypa = area > 0 ? (totalYield / area).toFixed(1) : '0';
        setText('lastHarvestCrop', harvestedCrop.name || harvestedCrop.cropName || NA);
        setText('lastHarvestDate', harvestedCrop.harvestDate ? `Harvested: ${formatDate(harvestedCrop.harvestDate)}` : NA);
        setText('lastHarvestTotalYield', totalYield ? `${totalYield} Quintals` : NA);
        setText('lastHarvestYieldPerAcre', `${ypa} Q/acre`);
        setText('lastHarvestQuality', harvestedCrop.quality || '—');
    } else {
        setText('lastHarvestCrop', NA);
        setText('lastHarvestDate', NA);
        setText('lastHarvestTotalYield', NA);
        setText('lastHarvestYieldPerAcre', NA);
        setText('lastHarvestQuality', '—');
    }

    // --- Current Crop ---
    const currentCrop = (crops || []).find(c => ['growing', 'planned'].includes((c.status || '').toLowerCase())) || (crops || [])[0];
    if (currentCrop) {
        const sowing = currentCrop.sowingDate || currentCrop.plantingDate;
        const daysAge = sowing ? calculateDaysAge(sowing) : null;
        const health = currentCrop.health != null ? currentCrop.health : null;
        setText('currentCropName', currentCrop.name || currentCrop.cropName || NA);
        setText('currentCropStage', currentCrop.growthStage || (daysAge != null ? growthStageFromDays(daysAge) : '—'));
        setText('currentCropAge', daysAge != null ? `${daysAge} Days` : '—');
        setText('currentCropArea', currentCrop.area ? `${currentCrop.area} Acres` : NA);
        setText('currentCropHealth', health != null ? `${health}%` : NA);
    } else {
        setText('currentCropName', NA);
        setText('currentCropStage', '—');
        setText('currentCropAge', '—');
        setText('currentCropArea', NA);
        setText('currentCropHealth', NA);
    }

    // --- Yield Performance ---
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

    setText('yieldExpected', expYpa ? `${expYpa.toFixed(1)} q/acre` : NA);
    setText('yieldActual', actYpa ? `${actYpa.toFixed(1)} q/acre` : NA);
    setText('yieldDiff', diff ? `${diff >= 0 ? '+' : ''}${diff.toFixed(1)} q/acre` : NA);
    setText('yieldPerfBadge', perf ? `${perf >= 0 ? '+' : ''}${perf.toFixed(1)}%` : NA);
    setText('yieldPerfSummary', perf ? (perf >= 0 ? 'Above Expected' : 'Below Target') : NA);

    // --- Water Usage (not stored in DB) ---
    setText('waterTotal', '—');
    setText('waterExpected', '—');
    setText('waterSavings', '—');
    setText('waterEfficiency', '—');

    // --- Resource Usage ---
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
    setText('resFertilizer', fertilizerQty ? `${fertilizerQty} kg` : NA);
    setText('resPesticide', pesticideQty ? `${pesticideQty} Liters` : NA);
    setText('resSeeds', seedsQty ? `${seedsQty} kg` : NA);
    setText('totalResourcesCount', (fertilizerQty || seedsQty || pesticideQty) ? `${fertilizerQty + seedsQty} kg / ${pesticideQty} L` : NA);

    // --- Financial Summary ---
    const revenue = finance ? (finance.revenue || 0) : 0;
    const totalExpenses = kpis.totalExpenses || 0;
    const netProfit = kpis.netIncome || 0;
    const margin = kpis.profitMargin != null ? kpis.profitMargin : null;

    setText('finCost', totalExpenses ? `₹${totalExpenses.toLocaleString('en-IN')}` : NA);
    setText('finRevenue', revenue ? `₹${revenue.toLocaleString('en-IN')}` : NA);
    setText('finProfit', netProfit ? `₹${netProfit.toLocaleString('en-IN')}` : NA);
    setText('finMargin', margin != null ? `Profit Margin: ${margin}%` : NA);
}

function growthStageFromDays(days) {
    if (days < 20) return 'Germination Stage';
    if (days < 50) return 'Vegetative Stage';
    if (days < 90) return 'Flowering Stage';
    return 'Ripening Stage';
}

/**
 * Section 3: Crop Condition Boxes
 */
function renderCropCondition(crops, issues, kpis) {
    const avgHealth = kpis.avgCropHealth;

    const healthEl = document.getElementById('condCropHealth');
    if (healthEl) {
        if (avgHealth != null) {
            healthEl.textContent = `${avgHealth}% — ${avgHealth >= 80 ? 'Healthy' : 'Moderate'}`;
            healthEl.className = `condition-status-badge ${avgHealth >= 80 ? 'badge-green' : 'badge-yellow'}`;
        } else {
            healthEl.textContent = NA;
            healthEl.className = 'condition-status-badge';
        }
    }

    // Soil moisture / water req / nutrients are sensor data not stored in DB.
    const staticEls = ['condSoilMoisture', 'condWaterReq', 'condNutrientStatus'];
    staticEls.forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.textContent = '—';
            el.className = 'condition-status-badge';
        }
    });

    const pestIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('pest') && (i.status || '').toLowerCase() !== 'resolved');
    const diseaseIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('disease') && (i.status || '').toLowerCase() !== 'resolved');

    const pestEl = document.getElementById('condPestRisk');
    if (pestEl) {
        const level = pestIssues.length > 0 ? 'Medium' : 'Low';
        pestEl.textContent = issues.length ? level : NA;
        pestEl.className = `condition-status-badge ${issues.length ? (level === 'Low' ? 'badge-green' : 'badge-yellow') : ''}`;
    }
    const diseaseEl = document.getElementById('condDiseaseRisk');
    if (diseaseEl) {
        const level = diseaseIssues.length > 0 ? 'Medium' : 'Low';
        diseaseEl.textContent = issues.length ? level : NA;
        diseaseEl.className = `condition-status-badge ${issues.length ? (level === 'Low' ? 'badge-green' : 'badge-yellow') : ''}`;
    }
}

/**
 * Section 4: Crop Issues - Display Only
 */
function renderCropIssues(issues) {
    const container = document.getElementById('cropIssuesList');
    if (!container) return;

    const issuesList = issues || [];

    if (issuesList.length === 0) {
        container.innerHTML = `<div class="no-data-msg">No active crop issues reported.</div>`;
        return;
    }

    container.innerHTML = issuesList.map(issue => {
        const severity = issue.priority || issue.severity || 'Medium';
        const severityClass = severity.charAt(0).toUpperCase() + severity.slice(1).toLowerCase();
        const status = issue.status || 'Monitoring';

        return `
            <div class="issue-item severity-${severityClass.toLowerCase()}">
                <div class="issue-icon">
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                        <line x1="12" y1="9" x2="12" y2="13"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                    </svg>
                </div>
                <div class="issue-content">
                    <div class="issue-header-row">
                        <span class="issue-title">${escapeHtml(issue.title || issue.description || 'Issue')}</span>
                        <div class="issue-tags">
                            <span class="tag-severity ${severityClass}">${severityClass}</span>
                            <span class="tag-status">${escapeHtml(status)}</span>
                        </div>
                    </div>
                    <p class="issue-desc">${escapeHtml(issue.description || '')}</p>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Section 5: Recommendations - only DB-sourced advisories, no defaults.
 */
function renderRecommendations(inspections, suggestions) {
    const container = document.getElementById('recommendationsList');
    if (!container) return;

    let recs = [];

    if (Array.isArray(inspections)) {
        inspections.forEach(insp => {
            if (insp.recommendations) {
                recs.push({
                    title: 'Inspection Advisory',
                    desc: insp.recommendations,
                    source: `Supervisor: ${insp.inspectorName || 'Field Inspector'}`,
                });
            }
        });
    }

    if (Array.isArray(suggestions)) {
        suggestions.forEach(sug => {
            if (sug.message || sug.subject) {
                recs.push({
                    title: sug.subject || 'Supervisor Suggestion',
                    desc: sug.message,
                    source: 'Supervisor Direct Advisory',
                });
            }
        });
    }

    if (recs.length === 0) {
        container.innerHTML = `<div class="no-data-msg">No recommendations available yet.</div>`;
        return;
    }

    container.innerHTML = recs.slice(0, 4).map(rec => `
        <div class="recommendation-item">
            <div class="rec-icon">💡</div>
            <div class="rec-content">
                <span class="rec-title">${escapeHtml(rec.title)}</span>
                <p class="rec-desc">${escapeHtml(rec.desc)}</p>
                <span class="rec-source">Source: ${escapeHtml(rec.source)}</span>
            </div>
        </div>
    `).join('');
}

/**
 * Section 6: Charts built purely from DB data.
 */
function renderAnalyticsCharts(crops, resources) {
    if (typeof Chart === 'undefined') {
        console.warn('Chart.js library not loaded.');
        return;
    }

    // --- Yield Comparison (Expected vs Actual by crop, only when data exists) ---
    const yieldCtx = document.getElementById('yieldChart')?.getContext('2d');
    if (yieldCtx) {
        if (yieldChartInstance) yieldChartInstance.destroy();

        const labelled = (crops || []).filter(c => parseFloat(c.expectedYield) || parseFloat(c.actualYield));
        const labels = labelled.length ? labelled.map(c => c.name || c.cropName || 'Crop') : ['No Data'];
        const expectedData = labelled.length ? labelled.map(c => parseFloat(c.expectedYield) || 0) : [0];
        const actualData = labelled.length ? labelled.map(c => parseFloat(c.actualYield) || 0) : [0];

        yieldChartInstance = new Chart(yieldCtx, {
            type: 'bar',
            data: {
                labels,
                datasets: [
                    {
                        label: 'Expected Yield (Q/acre)',
                        data: expectedData,
                        backgroundColor: 'rgba(75, 85, 99, 0.4)',
                        borderColor: '#4B5563',
                        borderWidth: 1,
                        borderRadius: 6,
                    },
                    {
                        label: 'Actual Yield (Q/acre)',
                        data: actualData,
                        backgroundColor: 'rgba(38, 98, 16, 0.8)',
                        borderColor: '#266210',
                        borderWidth: 1,
                        borderRadius: 6,
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'top', labels: { boxWidth: 12, font: { size: 11 } } }
                },
                scales: {
                    y: { beginAtZero: true, grid: { color: '#E2E8F0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }

    // --- Resource Consumption Doughnut ---
    const resourceCtx = document.getElementById('resourceChart')?.getContext('2d');
    if (resourceCtx) {
        if (resourceChartInstance) resourceChartInstance.destroy();

        let fertilizerQty = 0, pesticideQty = 0, seedsQty = 0, waterQty = 0;
        (resources || []).forEach(r => {
            const type = (r.type || '').toLowerCase();
            const qty = parseFloat(r.quantity) || 0;
            if (type.includes('fertilizer')) fertilizerQty += qty;
            else if (type.includes('pesticide')) pesticideQty += qty;
            else if (type.includes('seed')) seedsQty += qty;
            else if (type.includes('water')) waterQty += qty;
        });

        const hasData = fertilizerQty || pesticideQty || seedsQty || waterQty;
        resourceChartInstance = new Chart(resourceCtx, {
            type: 'doughnut',
            data: {
                labels: hasData ? ['Fertilizer (kg)', 'Pesticides (L)', 'Seeds (kg)', 'Water (kL)'] : ['No Data'],
                datasets: [{
                    data: hasData ? [fertilizerQty, pesticideQty, seedsQty, waterQty] : [1],
                    backgroundColor: hasData
                        ? ['#266210', '#D97706', '#2563EB', '#06B6D4']
                        : ['#E2E8F0'],
                    borderWidth: 2,
                    borderColor: '#FFFFFF'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { position: 'right', labels: { boxWidth: 12, font: { size: 11 } } }
                },
                cutout: '65%'
            }
        });
    }

    // --- Crop Health Trend (per crop) ---
    const healthTrendCtx = document.getElementById('healthTrendChart')?.getContext('2d');
    if (healthTrendCtx) {
        if (healthTrendChartInstance) healthTrendChartInstance.destroy();

        const withHealth = (crops || []).filter(c => c.health != null);
        const labels = withHealth.length ? withHealth.map(c => c.name || c.cropName || 'Crop') : ['No Data'];
        const data = withHealth.length ? withHealth.map(c => c.health) : [0];

        healthTrendChartInstance = new Chart(healthTrendCtx, {
            type: 'line',
            data: {
                labels,
                datasets: [{
                    label: 'Crop Health (%)',
                    data,
                    borderColor: '#266210',
                    backgroundColor: 'rgba(38, 98, 16, 0.1)',
                    fill: true,
                    tension: 0.3,
                    pointBackgroundColor: '#266210',
                    pointRadius: 4
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false }
                },
                scales: {
                    y: { min: 0, max: 100, grid: { color: '#E2E8F0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }
}

// Utility Helpers
function calculateDaysAge(sowingDateStr) {
    if (!sowingDateStr) return null;
    const sowingDate = new Date(sowingDateStr);
    if (isNaN(sowingDate.getTime())) return null;
    const today = new Date();
    const diffDays = Math.ceil(Math.abs(today - sowingDate) / (1000 * 60 * 60 * 24));
    return diffDays;
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function escapeHtml(str) {
    if (!str) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
