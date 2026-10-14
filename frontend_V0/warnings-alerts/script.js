/**
 * Warnings & Alerts - Uses Issues API
 */

let issues = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const archiveBtn = document.getElementById('archiveBtn');
    const weatherRefreshBtn = document.getElementById('weatherRefresh');
    
    const userRole = localStorage.getItem('userRole') || 'Farmer';
    api.registerSocket(userRole);
    
    api.on('issues:change', async (data) => {
        await loadIssues();
    });
    api.on('resources:change', loadModuleWarnings);
    api.on('crops:change', loadModuleWarnings);
    api.on('tasks:change', loadModuleWarnings);
    
    await Promise.all([loadIssues(), loadWeatherWarnings(), loadModuleWarnings()]);
    attachEventHandlers();
    attachSummaryFilters();
    updateSummaryCounts();
    ensureGridState();

    function ensureGridState() {
        const grid = document.querySelector('.warnings-grid');
        if (!grid) return;
        const hasCards = grid.querySelector('.warning-card');
        grid.querySelectorAll('.no-warnings').forEach(el => el.remove());
        if (!hasCards) {
            grid.insertAdjacentHTML('beforeend', `
                <div class="no-warnings">
                    <p>No active warnings right now. All systems look good.</p>
                </div>
            `);
        }
    }

    async function loadIssues() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            issues = await api.getIssues() || [];
            issues = issues
                .filter(i => i.status !== 'resolved' && i.status !== 'closed' && i.status !== 'archived')
                .map(i => ({ ...i, priority: String(i.priority || 'medium').toLowerCase() }))
                .filter(i => i.priority === 'high' || i.priority === 'medium' || i.priority === 'low')
                .sort((a, b) => {
                    const priorityOrder = { high: 0, medium: 1, low: 2 };
                    return priorityOrder[a.priority] - priorityOrder[b.priority];
                });
            
            renderIssues();
            updateSummaryCounts();
        } catch (error) {
            console.error('Failed to load issues:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderIssues() {
        const grid = document.querySelector('.warnings-grid');
        if (!grid) return;

        grid.querySelectorAll('[data-issue="1"]').forEach(el => el.remove());
        if (!issues.length) return;

        const html = issues.map(issue => {
            const priority = ['high', 'medium', 'low'].includes(issue.priority) ? issue.priority : 'medium';
            return cardHtml({
                id: issue.id,
                title: issue.title || 'Alert',
                desc: issue.description || issue.type || 'Alert',
                priority,
                category: issue.type || 'Alert'
            }, 'issue', `dismissIssue(${issue.id}, this)`);
        }).join('');
        grid.insertAdjacentHTML('beforeend', html);
        updateSummaryCounts();
    }

    function updateSummaryCounts() {
        const cards = document.querySelectorAll('.warnings-grid .warning-card[data-priority]');
        const highCount = Array.from(cards).filter(c => c.dataset.priority === 'high').length;
        const mediumCount = Array.from(cards).filter(c => c.dataset.priority === 'medium').length;
        const lowCount = Array.from(cards).filter(c => c.dataset.priority === 'low').length;

        const summaryCards = document.querySelectorAll('.summary-card');
        if (summaryCards[0]) summaryCards[0].querySelector('.summary-count').textContent = highCount;
        if (summaryCards[1]) summaryCards[1].querySelector('.summary-count').textContent = mediumCount;
        if (summaryCards[2]) summaryCards[2].querySelector('.summary-count').textContent = lowCount;

        try {
            localStorage.setItem('activeWarningsCounts', JSON.stringify({
                high: highCount,
                medium: mediumCount,
                low: lowCount,
                updatedAt: Date.now()
            }));
        } catch (e) {
            console.error('Failed to store warning counts:', e);
        }
    }

    let activeFilter = null;

    function attachSummaryFilters() {
        const summaryCards = document.querySelectorAll('.summary-card');
        summaryCards.forEach(card => {
            const applyFilter = () => {
                const priority = card.dataset.priority;
                activeFilter = activeFilter === priority ? null : priority;
                summaryCards.forEach(sc => sc.classList.toggle('active', sc.dataset.priority === activeFilter));
                document.querySelectorAll('.warnings-grid .warning-card').forEach(wc => {
                    wc.style.display = (activeFilter && wc.dataset.priority !== activeFilter) ? 'none' : '';
                });
            };
            card.addEventListener('click', applyFilter);
            card.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    applyFilter();
                }
            });
        });
    }

    window.viewIssueDetails = function(id) {
        window.location.href = `./view-details/index.html?id=${id}`;
    };

    window.dismissIssue = async function(id, btn) {
        try {
            await api.updateIssue(id, { status: 'resolved' });
            const card = btn.closest('.warning-card');
            if (card) card.remove();
            updateSummaryCounts();
            showNotification('Alert dismissed.', 'success');
        } catch (error) {
            showNotification('Failed to dismiss alert.', 'error');
        }
    };

    window.dismissWarning = function(btn) {
        const card = btn.closest('.warning-card');
        if (!card) return;
        card.remove();
        updateSummaryCounts();
        showNotification('Alert dismissed.', 'success');
    };

    function attachEventHandlers() {
        if (archiveBtn) {
            archiveBtn.addEventListener('click', async function() {
                try {
                    for (const issue of issues) {
                        if (issue.status === 'resolved') {
                            await api.updateIssue(issue.id, { status: 'archived' });
                        }
                    }
                    showNotification('Archived resolved alerts.', 'success');
                    await loadIssues();
                } catch (error) {
                    showNotification('Failed to archive.', 'error');
                }
            });
        }
    }

    function showNotification(message, type) {
        const existing = document.querySelector('.notification-toast');
        if (existing) existing.remove();

        const toast = document.createElement('div');
        toast.className = `notification-toast notification-${type}`;
        toast.textContent = message;
        Object.assign(toast.style, {
            position: 'fixed',
            bottom: '24px',
            right: '24px',
            padding: '12px 20px',
            borderRadius: '10px',
            background: type === 'success' ? '#266210' : type === 'info' ? '#266210' : '#cc3636',
            color: 'white',
            zIndex: '9999'
        });
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    const DEFAULT_COORDS = { lat: 28.6139, lon: 77.2090 };

    function getFarmCoordinates() {
        return new Promise((resolve) => {
            let geo = null;
            try {
                geo = navigator.geolocation;
            } catch (e) {
                return resolve(DEFAULT_COORDS);
            }
            if (!geo) return resolve(DEFAULT_COORDS);
            try {
                geo.getCurrentPosition(
                    (pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude }),
                    () => resolve(DEFAULT_COORDS),
                    { timeout: 6000, maximumAge: 600000 }
                );
            } catch (e) {
                resolve(DEFAULT_COORDS);
            }
        });
    }

    function formatDate(isoStr) {
        if (!isoStr) return '';
        const d = new Date(isoStr + 'T00:00:00');
        return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }

    function buildWeatherWarnings(data) {
        const warnings = [];
        const daily = data.daily || {};
        const dates = daily.time || [];
        const precip = daily.precipitation_sum || [];
        const tmax = daily.temperature_2m_max || [];
        const tmin = daily.temperature_2m_min || [];
        const wind = daily.wind_speed_10m_max || [];

        dates.forEach((date, i) => {
            const when = `on ${formatDate(date)}`;
            if (precip[i] >= 25) {
                warnings.push({ title: 'Heavy Rain Expected', desc: `Expected rainfall: ${Math.round(precip[i])}mm ${when}`, priority: 'high', category: 'Weather Alert' });
            } else if (precip[i] >= 5) {
                warnings.push({ title: 'Rain Expected', desc: `Expected rainfall: ${Math.round(precip[i])}mm ${when}`, priority: 'medium', category: 'Weather Alert' });
            }
            if (wind[i] >= 60) {
                warnings.push({ title: 'Strong Winds Expected', desc: `Wind speeds up to ${Math.round(wind[i])} km/h ${when}`, priority: 'high', category: 'Weather Alert' });
            } else if (wind[i] >= 40) {
                warnings.push({ title: 'Moderate Winds Expected', desc: `Wind speeds up to ${Math.round(wind[i])} km/h ${when}`, priority: 'medium', category: 'Weather Alert' });
            }
            if (tmax[i] >= 42) {
                warnings.push({ title: 'Extreme Heat Warning', desc: `Max temperature ${Math.round(tmax[i])}°C ${when}`, priority: 'high', category: 'Weather Alert' });
            } else if (tmax[i] >= 38) {
                warnings.push({ title: 'High Temperature Alert', desc: `Max temperature ${Math.round(tmax[i])}°C ${when}`, priority: 'medium', category: 'Weather Alert' });
            }
            if (tmin[i] <= 0) {
                warnings.push({ title: 'Frost Warning', desc: `Min temperature ${Math.round(tmin[i])}°C ${when}`, priority: 'high', category: 'Weather Alert' });
            } else if (tmin[i] <= 5) {
                warnings.push({ title: 'Cold Conditions Alert', desc: `Min temperature ${Math.round(tmin[i])}°C ${when}`, priority: 'medium', category: 'Weather Alert' });
            }
        });

        const seen = new Set();
        return warnings.filter(w => seen.has(w.title) ? false : (seen.add(w.title), true));
    }

    function cardHtml(w, marker, dismissExpr) {
        const onDismiss = dismissExpr || 'dismissWarning(this)';
        const viewFn = marker === 'issue' ? `viewIssueDetails(${w.id || 0})` : '';
        return `
            <div class="warning-card" data-priority="${w.priority}" data-${marker}="1">
                <div class="warning-card-body">
                    <div class="warning-meta">
                        <div class="warning-labels">
                            <span class="priority-label ${w.priority}">${w.priority.toUpperCase()} PRIORITY</span>
                            <span class="dot-sep"></span>
                            <span class="category-label">${w.category}</span>
                        </div>
                        <h3 class="warning-title">${w.title}</h3>
                        <div class="warning-details">
                            <div class="detail-row">
                                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                                </svg>
                                <span>${w.desc}</span>
                            </div>
                        </div>
                    </div>
                    <div class="warning-actions">
                        ${viewFn ? `<button class="btn-view-details" title="View details of the warning" onclick="${viewFn}">View Details</button>` : ''}
                        <button class="btn-complete" title="Mark as completed" onclick="${onDismiss}">
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="20 6 9 17 4 12"/>
                            </svg>
                            Completed
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    function setWeatherStatus(message, coords) {
        const status = document.getElementById('weatherStatus');
        if (!status) return;
        const textEl = status.querySelector('.weather-status-text');
        if (!textEl) return;
        const updatedAt = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const loc = coords ? ` (${coords.lat.toFixed(2)}, ${coords.lon.toFixed(2)})` : '';
        textEl.textContent = `${message}${loc} • Updated ${updatedAt}`;
    }

    async function loadWeatherWarnings() {
        const grid = document.querySelector('.warnings-grid');
        if (!grid) return;
        try {
            const coords = await getFarmCoordinates();
            const url = `https://api.open-meteo.com/v1/forecast?latitude=${coords.lat}&longitude=${coords.lon}` +
                `&daily=precipitation_sum,precipitation_probability_max,temperature_2m_max,temperature_2m_min,wind_speed_10m_max` +
                `&forecast_days=3&timezone=auto`;
            const response = await fetch(url);
            if (!response.ok) throw new Error('Weather request failed');
            const data = await response.json();
            const warnings = buildWeatherWarnings(data);

            grid.querySelectorAll('[data-weather="1"]').forEach(el => el.remove());
            if (warnings.length) {
                grid.insertAdjacentHTML('afterbegin', warnings.map(w => cardHtml(w, 'weather')).join(''));
                setWeatherStatus(`Live weather loaded from Open-Meteo`, coords);
            } else {
                setWeatherStatus('No active weather warnings for your area', coords);
            }
            updateSummaryCounts();
        } catch (error) {
            console.error('Weather integration failed:', error);
            setWeatherStatus('Weather service unavailable', null);
        }
    }

    async function loadModuleWarnings() {
        const grid = document.querySelector('.warnings-grid');
        if (!grid) return;
        try {
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todayStr = new Date().toISOString().split('T')[0];

            const [resources, crops, tasks, finance, attendance, leaves, inspections, approvals] = await Promise.all([
                api.getResources().catch(() => []),
                api.getCrops().catch(() => []),
                api.getTasks().catch(() => []),
                api.getFinance().catch(() => []),
                api.getAttendanceByDate(todayStr).catch(() => []),
                api.getPendingLeaves().catch(() => []),
                api.getInspectionRequests().catch(() => []),
                api.getPendingApprovals().catch(() => [])
            ]);
            const warnings = [];

            (resources || []).forEach(r => {
                const qty = Number(r.quantity) || 0;
                const threshold = Number(r.threshold) || 0;
                const lowStatus = r.status === 'low' || r.status === 'out';
                if (r.status === 'out' || (lowStatus && qty <= 0)) {
                    warnings.push({ title: `${r.name} Out of Stock`, desc: `Quantity: ${qty} ${r.unit || 'units'}`, priority: 'high', category: 'Resource Management' });
                } else if (lowStatus || (threshold > 0 && qty <= threshold)) {
                    warnings.push({ title: `${r.name} Stock Low`, desc: `Only ${qty} ${r.unit || 'units'} left (threshold: ${threshold})`, priority: 'medium', category: 'Resource Management' });
                }
            });

            (crops || []).forEach(c => {
                const harvestDate = c.harvestDate ? new Date(c.harvestDate + 'T00:00:00') : null;
                const sowingDate = c.sowingDate ? new Date(c.sowingDate + 'T00:00:00') : null;
                if (harvestDate) {
                    const diffDays = Math.round((harvestDate - today) / 86400000);
                    if (c.status === 'ready' || diffDays <= 0) {
                        warnings.push({ title: `${c.name} Ready to Harvest`, desc: `Harvest date: ${c.harvestDate}`, priority: 'high', category: 'Crop Timeline' });
                    } else if (diffDays <= 7) {
                        warnings.push({ title: `${c.name} Harvest Due Soon`, desc: `Harvest in ${diffDays} day${diffDays === 1 ? '' : 's'} (${c.harvestDate})`, priority: 'medium', category: 'Crop Timeline' });
                    }
                }
                if (sowingDate && c.status === 'planned') {
                    const diffDays = Math.round((sowingDate - today) / 86400000);
                    if (diffDays <= 0) {
                        warnings.push({ title: `${c.name} Sowing Overdue`, desc: `Planned sowing date: ${c.sowingDate}`, priority: 'high', category: 'Crop Timeline' });
                    }
                }
            });

            let reminderCount = 0;
            (tasks || []).forEach(t => {
                if (t.status === 'completed' || t.status === 'cancelled') return;
                const deadline = t.deadline ? new Date(t.deadline + 'T00:00:00') : null;
                const prio = ['high', 'medium', 'low'].includes(t.priority) ? t.priority : 'medium';
                if (deadline) {
                    const diffDays = Math.round((deadline - today) / 86400000);
                    if (diffDays < 0) {
                        warnings.push({ title: `Overdue Task: ${t.title}`, desc: `Deadline was ${t.deadline}`, priority: 'high', category: 'Worker Management' });
                        return;
                    }
                    if (diffDays <= 3) {
                        warnings.push({ title: `Task Due Soon: ${t.title}`, desc: `Due ${diffDays === 0 ? 'today' : `in ${diffDays} day${diffDays === 1 ? '' : 's'}`} (${t.deadline})`, priority: prio, category: 'Worker Management' });
                        return;
                    }
                }
                if (reminderCount < 4) {
                    reminderCount++;
                    warnings.push({ title: `Reminder: ${t.title}`, desc: `Due: ${t.deadline || 'Not set'}`, priority: prio, category: 'Reminder' });
                }
            });

            const financeArr = Array.isArray(finance) ? finance : (finance ? [finance] : []);
            financeArr.forEach(f => {
                const revenue = Number(f.revenue) || 0;
                const expenses = f.expenses || {};
                const totalExpenses = Object.values(expenses).reduce((s, v) => s + (Number(v) || 0), 0);
                if (totalExpenses > revenue) {
                    warnings.push({ title: 'Expenses Exceeding Revenue', desc: `Spent ₹${totalExpenses.toLocaleString('en-IN')} vs ₹${revenue.toLocaleString('en-IN')} income`, priority: 'medium', category: 'Finance' });
                }
            });

            const attendanceList = attendance || [];
            const pendingCheckins = attendanceList.filter(a => a.status === 'pending_checkin' || a.status === 'pending_checkout');
            if (pendingCheckins.length) {
                warnings.push({ title: 'Worker Attendance Pending', desc: `${pendingCheckins.length} worker(s) with pending check-in/check-out today`, priority: 'medium', category: 'Attendance' });
            }
            const absentToday = attendanceList.filter(a => a.status === 'absent');
            if (absentToday.length) {
                warnings.push({ title: 'Workers Absent Today', desc: `${absentToday.length} worker(s) marked absent today`, priority: 'medium', category: 'Attendance' });
            }

            const leaveList = leaves || [];
            const pendingLeaves = leaveList.filter(l => l.status === 'pending');
            if (pendingLeaves.length) {
                warnings.push({ title: 'Leave Requests Awaiting Approval', desc: `${pendingLeaves.length} leave request(s) pending`, priority: 'medium', category: 'Leave Management' });
            }

            const reqList = inspections || [];
            const pendingRequests = reqList.filter(r => r.status === 'pending');
            if (pendingRequests.length) {
                warnings.push({ title: 'Pending Inspection Requests', desc: `${pendingRequests.length} inspection request(s) awaiting response`, priority: 'medium', category: 'Inspections' });
            }

            const approvalList = approvals || [];
            if (approvalList.length) {
                warnings.push({ title: 'Users Awaiting Approval', desc: `${approvalList.length} new user(s) need approval`, priority: 'high', category: 'User Management' });
            }

            warnings = warnings.slice(0, 12);

            grid.querySelectorAll('[data-module="1"]').forEach(el => el.remove());
            if (warnings.length) {
                const html = warnings.map(w => cardHtml(w, 'module')).join('');
                const weatherCards = grid.querySelectorAll('[data-weather="1"]');
                if (weatherCards.length) {
                    weatherCards[weatherCards.length - 1].insertAdjacentHTML('afterend', html);
                } else {
                    grid.insertAdjacentHTML('afterbegin', html);
                }
            }
            updateSummaryCounts();
        } catch (error) {
            console.error('Module warnings failed:', error);
        }
    }

    if (weatherRefreshBtn) {
        weatherRefreshBtn.addEventListener('click', loadWeatherWarnings);
    }

    setInterval(() => { loadIssues(); ensureGridState(); }, 30000);
    setInterval(() => { loadWeatherWarnings(); ensureGridState(); }, 15 * 60 * 1000);
    setInterval(() => { loadModuleWarnings(); ensureGridState(); }, 60 * 1000);
});