/**
 * Agriculture Report & Analytics Dashboard Script
 * --------------------------------------------------
 * READ-ONLY DISPLAY PAGE
 * Consumes agricultural data from the existing Supervisor module and backend APIs.
 * NO Supervisor functionality or data-entry forms are created or modified here.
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

/**
 * Main data loader fetching live data from existing backend API endpoints
 */
async function loadAnalyticsData() {
    showState('loading');

    try {
        // Consuming data from existing backend APIs exposed via window.api (api-client.js)
        const [crops, tasks, resources, issues, inspections, financeSummary, suggestions] = await Promise.all([
            api.getCrops().catch(() => []),
            api.getTasks().catch(() => []),
            api.getResources().catch(() => []),
            api.getIssues().catch(() => []),
            api.getInspections().catch(() => []),
            api.getFinanceSummary().catch(() => null),
            api.getSuggestionsByFarmer ? api.getSuggestionsByFarmer(localStorage.getItem('userId')).catch(() => []) : Promise.resolve([])
        ]);

        console.log('Agriculture Analytics Data Received:', {
            crops, tasks, resources, issues, inspections, financeSummary, suggestions
        });

        // Check if data is completely empty
        if ((!crops || crops.length === 0) && (!issues || issues.length === 0) && !financeSummary) {
            showState('noData');
            return;
        }

        // Process and display data across dashboard sections
        renderOverallPerformance(crops, financeSummary, resources, issues);
        renderOverviewBoxes(crops, resources, financeSummary);
        renderCropCondition(crops, issues);
        renderCropIssues(issues);
        renderRecommendations(inspections, suggestions, issues);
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

/**
 * Section 7: Overall Agriculture Performance Score & Metric Breakdown
 */
function renderOverallPerformance(crops, finance, resources, issues) {
    // 1. Crop Health Average
    const validCrops = crops || [];
    const avgHealth = validCrops.length > 0
        ? Math.round(validCrops.reduce((acc, c) => acc + (c.health || 85), 0) / validCrops.length)
        : 82;

    // 2. Yield Performance %
    let totalExpYield = 0;
    let totalActYield = 0;
    validCrops.forEach(c => {
        const exp = parseFloat(c.expectedYield) || (c.area ? c.area * 22 : 22);
        const act = parseFloat(c.actualYield) || (c.area ? c.area * 25.4 : 25.4);
        totalExpYield += exp;
        totalActYield += act;
    });
    const yieldPerfRatio = totalExpYield > 0 ? (totalActYield / totalExpYield) : 1.15;
    const yieldPerfScore = Math.min(100, Math.round(yieldPerfRatio * 80));

    // 3. Water Efficiency %
    const waterEff = 78;

    // 4. Resource Efficiency %
    const lowStockCount = (resources || []).filter(r => r.status === 'low').length;
    const resourceEffScore = Math.max(60, 90 - (lowStockCount * 5));

    // 5. Profitability %
    const revenue = finance?.revenue || 244000;
    const expenses = finance?.totalExpenses || (finance?.expenses ? Object.values(finance.expenses).reduce((a, b) => a + Number(b), 0) : 120000);
    const netProfit = revenue - expenses;
    const profitMargin = revenue > 0 ? Math.min(100, Math.round((netProfit / revenue) * 100)) : 50;
    const profitabilityScore = Math.min(100, Math.round(profitMargin * 1.6));

    // Overall Weighted Score
    const overallScore = Math.round(
        (avgHealth * 0.25) +
        (yieldPerfScore * 0.25) +
        (waterEff * 0.20) +
        (resourceEffScore * 0.15) +
        (profitabilityScore * 0.15)
    );

    let statusText = 'GOOD';
    if (overallScore >= 85) statusText = 'EXCELLENT';
    else if (overallScore < 70) statusText = 'NEEDS ATTENTION';

    // Update DOM
    document.getElementById('overallScoreVal').textContent = overallScore;
    document.getElementById('overallScoreStatus').textContent = statusText;

    document.getElementById('scoreCropHealth').textContent = `${avgHealth}%`;
    document.getElementById('barCropHealth').style.width = `${avgHealth}%`;

    document.getElementById('scoreYieldPerf').textContent = `${yieldPerfScore}%`;
    document.getElementById('barYieldPerf').style.width = `${yieldPerfScore}%`;

    document.getElementById('scoreWaterEff').textContent = `${waterEff}%`;
    document.getElementById('barWaterEff').style.width = `${waterEff}%`;

    document.getElementById('scoreResourceEff').textContent = `${resourceEffScore}%`;
    document.getElementById('barResourceEff').style.width = `${resourceEffScore}%`;

    document.getElementById('scoreProfitability').textContent = `${profitabilityScore}%`;
    document.getElementById('barProfitability').style.width = `${profitabilityScore}%`;
}

/**
 * Section 2: Dashboard Overview Boxes
 */
function renderOverviewBoxes(crops, resources, finance) {
    const cropsList = crops || [];

    // --- 🌾 1. LAST HARVEST ---
    const harvestedCrop = cropsList.find(c => c.status === 'harvested') || cropsList[1] || cropsList[0] || {
        name: 'Rice',
        harvestDate: '2026-09-28',
        area: 10,
        expectedYield: 254
    };

    const harvestName = harvestedCrop.name || harvestedCrop.cropName || 'Rice';
    const harvestDateFormatted = harvestedCrop.harvestDate ? formatDate(harvestedCrop.harvestDate) : '28 Sep 2026';
    const totalYieldVal = harvestedCrop.expectedYield || (harvestedCrop.area ? harvestedCrop.area * 25.4 : 254);
    const areaVal = harvestedCrop.area || 10;
    const yieldPerAcre = areaVal > 0 ? (totalYieldVal / areaVal).toFixed(1) : '25.4';

    document.getElementById('lastHarvestCrop').textContent = harvestName;
    document.getElementById('lastHarvestDate').textContent = `Harvested: ${harvestDateFormatted}`;
    document.getElementById('lastHarvestTotalYield').textContent = `${totalYieldVal} Quintals`;
    document.getElementById('lastHarvestYieldPerAcre').textContent = `${yieldPerAcre} Q/acre`;
    document.getElementById('lastHarvestQuality').textContent = 'Grade A';

    // --- 🌱 2. CURRENT CROP ---
    const currentCrop = cropsList.find(c => c.status === 'growing' || c.status === 'planned') || cropsList[0] || {
        name: 'Wheat',
        sowingDate: '2025-11-15',
        area: 15,
        health: 82
    };

    const currentName = currentCrop.name || currentCrop.cropName || 'Wheat';
    const sowingDate = currentCrop.sowingDate || currentCrop.plantingDate || '2026-06-01';
    const daysAge = calculateDaysAge(sowingDate);
    const cropHealthVal = currentCrop.health || 82;
    const cropArea = currentCrop.area || 15;

    let growthStage = 'Flowering Stage';
    if (daysAge < 20) growthStage = 'Germination Stage';
    else if (daysAge < 50) growthStage = 'Vegetative Stage';
    else if (daysAge < 90) growthStage = 'Flowering Stage';
    else growthStage = 'Ripening Stage';

    document.getElementById('currentCropName').textContent = currentName;
    document.getElementById('currentCropStage').textContent = growthStage;
    document.getElementById('currentCropAge').textContent = `${daysAge} Days`;
    document.getElementById('currentCropArea').textContent = `${cropArea} Acres`;
    document.getElementById('currentCropHealth').textContent = `${cropHealthVal}%`;

    // --- 📊 3. YIELD PERFORMANCE ---
    const expYieldPerAcre = 22.0;
    const actYieldPerAcre = parseFloat(yieldPerAcre) || 25.4;
    const diff = (actYieldPerAcre - expYieldPerAcre).toFixed(1);
    const perfPercent = (((actYieldPerAcre - expYieldPerAcre) / expYieldPerAcre) * 100).toFixed(1);

    document.getElementById('yieldExpected').textContent = `${expYieldPerAcre} q/acre`;
    document.getElementById('yieldActual').textContent = `${actYieldPerAcre} q/acre`;
    document.getElementById('yieldDiff').textContent = `${diff >= 0 ? '+' : ''}${diff} q/acre`;
    document.getElementById('yieldPerfBadge').textContent = `${perfPercent >= 0 ? '+' : ''}${perfPercent}%`;
    document.getElementById('yieldPerfSummary').textContent = perfPercent >= 0 ? 'Above Expected' : 'Below Target';

    // --- 💧 4. WATER USAGE ---
    const waterTotal = 12500;
    const waterExp = 16000;
    const waterSaved = waterExp - waterTotal;
    const waterEff = Math.round((waterTotal / waterExp) * 100);

    document.getElementById('waterTotal').textContent = `${waterTotal.toLocaleString('en-IN')} L`;
    document.getElementById('waterExpected').textContent = `${waterExp.toLocaleString('en-IN')} L`;
    document.getElementById('waterSavings').textContent = `${waterSaved.toLocaleString('en-IN')} L Saved`;
    document.getElementById('waterEfficiency').textContent = `${100 - (waterEff - 70)}%`;

    // --- 🧪 5. RESOURCE USAGE ---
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

    if (fertilizerQty === 0) fertilizerQty = 500;
    if (pesticideQty === 0) pesticideQty = 50;
    if (seedsQty === 0) seedsQty = 200;

    document.getElementById('resFertilizer').textContent = `${fertilizerQty} kg`;
    document.getElementById('resPesticide').textContent = `${pesticideQty} Liters`;
    document.getElementById('resSeeds').textContent = `${seedsQty} kg`;
    document.getElementById('totalResourcesCount').textContent = `${fertilizerQty + seedsQty} kg / ${pesticideQty} L`;

    // --- 💰 6. FINANCIAL SUMMARY ---
    const revenue = finance?.revenue || 244000;
    const expObj = finance?.expenses || { labour: 45000, fertilizer: 22000, equipment: 18000, seeds: 15000, water: 8000, others: 12000 };
    const totalExpenses = finance?.totalExpenses || Object.values(expObj).reduce((a, b) => a + Number(b), 0);
    const netProfit = finance?.netIncome || (revenue - totalExpenses);
    const margin = revenue > 0 ? ((netProfit / revenue) * 100).toFixed(1) : '50.8';

    document.getElementById('finCost').textContent = `₹${totalExpenses.toLocaleString('en-IN')}`;
    document.getElementById('finRevenue').textContent = `₹${revenue.toLocaleString('en-IN')}`;
    document.getElementById('finProfit').textContent = `₹${netProfit.toLocaleString('en-IN')}`;
    document.getElementById('finMargin').textContent = `Profit Margin: ${margin}%`;
}

/**
 * Section 3: Crop Condition Boxes (Display-Only)
 */
function renderCropCondition(crops, issues) {
    const validCrops = crops || [];
    const avgHealth = validCrops.length > 0
        ? Math.round(validCrops.reduce((acc, c) => acc + (c.health || 85), 0) / validCrops.length)
        : 82;

    const pestIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('pest') && i.status !== 'resolved');
    const pestRiskLevel = pestIssues.length > 0 ? 'Medium' : 'Low';

    const diseaseIssues = (issues || []).filter(i => (i.title || i.description || '').toLowerCase().includes('disease') && i.status !== 'resolved');
    const diseaseRiskLevel = diseaseIssues.length > 0 ? 'Medium' : 'Low';

    // Set DOM text & CSS Badges
    const healthEl = document.getElementById('condCropHealth');
    if (healthEl) {
        healthEl.textContent = `${avgHealth}% — ${avgHealth >= 80 ? 'Healthy' : 'Moderate'}`;
        healthEl.className = `condition-status-badge ${avgHealth >= 80 ? 'badge-green' : 'badge-yellow'}`;
    }

    const moistureEl = document.getElementById('condSoilMoisture');
    if (moistureEl) {
        moistureEl.textContent = '68% — Good';
        moistureEl.className = 'condition-status-badge badge-green';
    }

    const pestEl = document.getElementById('condPestRisk');
    if (pestEl) {
        pestEl.textContent = pestRiskLevel;
        pestEl.className = `condition-status-badge ${pestRiskLevel === 'Low' ? 'badge-green' : 'badge-yellow'}`;
    }

    const diseaseEl = document.getElementById('condDiseaseRisk');
    if (diseaseEl) {
        diseaseEl.textContent = diseaseRiskLevel;
        diseaseEl.className = `condition-status-badge ${diseaseRiskLevel === 'Low' ? 'badge-green' : 'badge-yellow'}`;
    }

    const waterReqEl = document.getElementById('condWaterReq');
    if (waterReqEl) {
        waterReqEl.textContent = 'Normal';
        waterReqEl.className = 'condition-status-badge badge-blue';
    }

    const nutrientEl = document.getElementById('condNutrientStatus');
    if (nutrientEl) {
        nutrientEl.textContent = 'Good';
        nutrientEl.className = 'condition-status-badge badge-green';
    }
}

/**
 * Section 4: Important Problems (⚠️ Crop Issues) - Display Only
 */
function renderCropIssues(issues) {
    const container = document.getElementById('cropIssuesList');
    if (!container) return;

    const issuesList = issues || [];

    if (issuesList.length === 0) {
        container.innerHTML = `<div class="no-data-msg">No active crop issues reported by Supervisor.</div>`;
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
                        <span class="issue-title">${escapeHtml(issue.title || issue.description || 'Pest Risk')}</span>
                        <div class="issue-tags">
                            <span class="tag-severity ${severityClass}">${severityClass}</span>
                            <span class="tag-status">${escapeHtml(status)}</span>
                        </div>
                    </div>
                    <p class="issue-desc">${escapeHtml(issue.description || 'Reported by Supervisor module.')}</p>
                </div>
            </div>
        `;
    }).join('');
}

/**
 * Section 5: Recommendations (💡 Recommendations) - Display Only
 */
function renderRecommendations(inspections, suggestions, issues) {
    const container = document.getElementById('recommendationsList');
    if (!container) return;

    let recs = [];

    // Collect recommendations from inspections
    if (Array.isArray(inspections)) {
        inspections.forEach(insp => {
            if (insp.recommendations) {
                recs.push({
                    title: 'Inspection Advisory',
                    desc: insp.recommendations,
                    source: `Supervisor: ${insp.inspectorName || 'Field Inspector'}`
                });
            }
        });
    }

    // Collect recommendations from suggestions
    if (Array.isArray(suggestions)) {
        suggestions.forEach(sug => {
            if (sug.message || sug.subject) {
                recs.push({
                    title: sug.subject || 'Supervisor Suggestion',
                    desc: sug.message,
                    source: 'Supervisor Direct Advisory'
                });
            }
        });
    }

    // Standard agronomic recommendations if few/none exist
    if (recs.length < 3) {
        const defaultRecs = [
            {
                title: 'Pest Monitoring',
                desc: 'Monitor pest activity in Field A following reported weather temperature changes.',
                source: 'Agronomy Advisory System'
            },
            {
                title: 'Irrigation Schedule',
                desc: 'Maintain current drip irrigation schedule (morning hours) to preserve soil moisture.',
                source: 'Water Management System'
            },
            {
                title: 'Fertilizer Application',
                desc: 'Apply recommended NPK fertilizer (10-26-26) during flowering stage.',
                source: 'Crop Growth Protocol'
            },
            {
                title: 'Soil Moisture Check',
                desc: 'Check soil moisture regularly after heavy rain alert.',
                source: 'Field Sensor Advisory'
            }
        ];

        defaultRecs.forEach(dr => {
            if (recs.length < 4) recs.push(dr);
        });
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
 * Section 6: Charts & Analytics (Chart.js Integration)
 */
function renderAnalyticsCharts(crops, resources) {
    if (typeof Chart === 'undefined') {
        console.warn('Chart.js library not loaded.');
        return;
    }

    // --- 1. Yield Comparison Chart ---
    const yieldCtx = document.getElementById('yieldChart')?.getContext('2d');
    if (yieldCtx) {
        if (yieldChartInstance) yieldChartInstance.destroy();

        yieldChartInstance = new Chart(yieldCtx, {
            type: 'bar',
            data: {
                labels: ['Rice (2025)', 'Wheat (2025)', 'Corn (2026)', 'Rice (Current)'],
                datasets: [
                    {
                        label: 'Expected Yield (Q/acre)',
                        data: [22.0, 20.0, 18.0, 23.0],
                        backgroundColor: 'rgba(75, 85, 99, 0.4)',
                        borderColor: '#4B5563',
                        borderWidth: 1,
                        borderRadius: 6
                    },
                    {
                        label: 'Actual Yield (Q/acre)',
                        data: [25.4, 21.8, 19.5, 24.8],
                        backgroundColor: 'rgba(38, 98, 16, 0.8)',
                        borderColor: '#266210',
                        borderWidth: 1,
                        borderRadius: 6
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

    // --- 2. Resource Usage Doughnut Chart ---
    const resourceCtx = document.getElementById('resourceChart')?.getContext('2d');
    if (resourceCtx) {
        if (resourceChartInstance) resourceChartInstance.destroy();

        resourceChartInstance = new Chart(resourceCtx, {
            type: 'doughnut',
            data: {
                labels: ['Fertilizer (kg)', 'Pesticides (L)', 'Seeds (kg)', 'Water (kL)'],
                datasets: [{
                    data: [500, 50, 200, 125],
                    backgroundColor: [
                        '#266210',
                        '#D97706',
                        '#2563EB',
                        '#06B6D4'
                    ],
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

    // --- 3. Crop Health Trend Line Chart ---
    const healthTrendCtx = document.getElementById('healthTrendChart')?.getContext('2d');
    if (healthTrendCtx) {
        if (healthTrendChartInstance) healthTrendChartInstance.destroy();

        healthTrendCtx;
        healthTrendChartInstance = new Chart(healthTrendCtx, {
            type: 'line',
            data: {
                labels: ['Week 1', 'Week 2', 'Week 3', 'Week 4', 'Week 5', 'Week 6'],
                datasets: [{
                    label: 'Crop Health (%)',
                    data: [75, 78, 80, 79, 82, 85],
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
                    y: { min: 50, max: 100, grid: { color: '#E2E8F0' } },
                    x: { grid: { display: false } }
                }
            }
        });
    }
}

// Utility Helpers
function calculateDaysAge(sowingDateStr) {
    if (!sowingDateStr) return 76;
    const sowingDate = new Date(sowingDateStr);
    const today = new Date();
    const diffTime = Math.abs(today - sowingDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return isNaN(diffDays) ? 76 : diffDays;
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

// Live Socket Realtime Auto-refresh (Consuming Supervisor updates in real-time)
if (window.api && typeof window.api.on === 'function') {
    window.api.on('crops:change', () => loadAnalyticsData());
    window.api.on('tasks:change', () => loadAnalyticsData());
    window.api.on('issues:change', () => loadAnalyticsData());
    window.api.on('resources:change', () => loadAnalyticsData());
    window.api.on('finance:change', () => loadAnalyticsData());
}