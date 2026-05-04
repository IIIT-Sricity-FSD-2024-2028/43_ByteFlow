document.addEventListener('DOMContentLoaded', function() {
    loadAnalyticsData();
});

async function loadAnalyticsData() {
    try {
        const [crops, tasks, workers, finance, issues, lowStock, inspections] = await Promise.all([
            api.getCrops(),
            api.getTasks(),
            api.getUsersByRole('Worker'),
            api.getFinanceSummary().catch(() => null),
            api.getIssues(),
            api.getLowStockResources().catch(() => []),
            api.getInspections().catch(() => [])
        ]);

        const totalCrops = crops?.length || 0;
        const activeTasksCount = tasks?.filter(t => t.status === 'pending' || t.status === 'in-progress')?.length || 0;
        const totalWorkers = workers?.length || 0;
        const netProfit = finance?.netIncome || 0;
        const completedInspections = inspections?.filter(i => i.status === 'completed')?.length || 0;
        const pendingInspections = inspections?.filter(i => i.status !== 'completed')?.length || 0;

        document.getElementById('totalCrops').textContent = totalCrops;
        document.getElementById('activeTasks').textContent = activeTasksCount;
        document.getElementById('totalWorkers').textContent = totalWorkers;
        document.getElementById('netProfit').textContent = `₹${netProfit.toLocaleString('en-IN')}`;
        document.getElementById('completedInspections').textContent = completedInspections;
        document.getElementById('pendingInspections').textContent = pendingInspections;

        renderActionItems(tasks, issues, lowStock);
        renderAchievements(crops, tasks, finance, issues);

        const totalArea = crops?.reduce((sum, c) => sum + (c.area || 0), 0) || 0;
        const completedTasks = tasks?.filter(t => t.status === 'completed')?.length || 0;
        const pendingTasks = tasks?.filter(t => t.status === 'pending')?.length || 0;

        console.log('Analytics loaded:', {
            crops: totalCrops,
            area: totalArea,
            tasks: { active: activeTasksCount, completed: completedTasks, pending: pendingTasks },
            workers: totalWorkers,
            revenue: finance?.revenue || 0,
            expenses: finance?.totalExpenses || 0,
            netProfit: netProfit
        });

    } catch (error) {
        console.error('Failed to load analytics:', error);
        document.getElementById('totalCrops').textContent = '?';
        document.getElementById('activeTasks').textContent = '?';
        document.getElementById('totalWorkers').textContent = '?';
        document.getElementById('netProfit').textContent = '?';
    }
}

function renderActionItems(tasks, issues, lowStock) {
    const container = document.querySelector('.action-items-list');
    if (!container) return;

    let items = [];

    // 1. Low Stock Resources (Orange)
    if (Array.isArray(lowStock)) {
        lowStock.forEach(item => {
            items.push({
                icon: 'icon-orange',
                svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                        <line x1="12" y1="9" x2="12" y2="13"/>
                        <line x1="12" y1="17" x2="12.01" y2="17"/>
                      </svg>`,
                title: `Low ${item.name} Stock`,
                desc: `Current stock for ${item.name} is ${item.quantity} ${item.unit || 'units'}.`
            });
        });
    }

    // 2. High Priority Issues (Amber)
    const highIssues = issues?.filter(i => i.priority === 'high' && i.status !== 'resolved') || [];
    highIssues.forEach(issue => {
        items.push({
            icon: 'icon-amber',
            svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M12 2v6M12 22v-6M4.93 4.93l4.24 4.24M14.83 14.83l4.24 4.24M2 12h6M22 12h-6M4.93 19.07l4.24-4.24M14.83 9.17l4.24-4.24"/>
                  </svg>`,
            title: 'High Priority Alert',
            desc: issue.title || issue.description || 'Action required'
        });
    });

    // 3. Pending High Priority Tasks (Purple)
    const urgentTasks = tasks?.filter(t => t.priority === 'high' && t.status === 'pending') || [];
    urgentTasks.forEach(task => {
        items.push({
            icon: 'icon-purple',
            svg: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="3"/>
                    <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"/>
                  </svg>`,
            title: 'Task Reminder',
            desc: task.title || 'Urgent task pending'
        });
    });

    if (items.length === 0) {
        container.innerHTML = '<div class="no-data">No urgent action items</div>';
        return;
    }

    container.innerHTML = items.slice(0, 5).map(item => `
        <div class="action-item">
            <div class="action-icon ${item.icon}">
                ${item.svg}
            </div>
            <div class="action-content">
                <h4>${item.title}</h4>
                <p>${item.desc}</p>
            </div>
        </div>
    `).join('');
}

function renderAchievements(crops, tasks, finance, issues) {
    const achievementsList = document.querySelector('.achievements-list');
    if (!achievementsList) return;

    const achievements = [];

    // 1. Harvest Success
    const harvestedCrops = crops?.filter(c => c.status === 'harvested') || [];
    harvestedCrops.forEach(crop => {
        achievements.push({
            icon: 'icon-green',
            title: `${crop.name} Harvest Completed`,
            desc: `Successfully harvested from ${crop.field || 'the field'}.`
        });
    });

    // 2. Task Efficiency
    const completedTasks = tasks?.filter(t => t.status === 'completed') || [];
    const totalTasks = tasks?.length || 0;
    if (totalTasks >= 5 && (completedTasks.length / totalTasks) >= 0.7) {
        achievements.push({
            icon: 'icon-blue',
            title: 'High Operational Efficiency',
            desc: `${Math.round((completedTasks.length / totalTasks) * 100)}% of tasks completed successfully.`
        });
    }

    // 3. Financial Health
    if (finance && finance.netIncome > 0) {
        achievements.push({
            icon: 'icon-blue',
            title: 'Profitability Milestone',
            desc: `Farm is operating profitably with ₹${finance.netIncome.toLocaleString('en-IN')} net income.`
        });
    }

    // 4. Issue Resolution
    const openIssues = issues?.filter(i => i.status === 'open' || i.status === 'in-progress') || [];
    if (issues && issues.length > 0 && openIssues.length === 0) {
        achievements.push({
            icon: 'icon-green',
            title: 'Zero Open Issues',
            desc: 'All reported farm issues have been successfully resolved.'
        });
    }

    if (achievements.length === 0) {
        achievementsList.innerHTML = '<div class="no-data">No recent achievements yet. Keep working to hit milestones!</div>';
        return;
    }

    achievementsList.innerHTML = achievements.slice(0, 3).map(ach => `
        <div class="achievement-item">
            <div class="achievement-icon ${ach.icon}">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="8" r="7"/>
                    <polyline points="8.21 13.89 7 23 12 20 17 23 15.79 13.88"/>
                </svg>
            </div>
            <div class="achievement-content">
                <h4>${ach.title}</h4>
                <p>${ach.desc}</p>
            </div>
        </div>
    `).join('');
}

api.on('crops:change', () => loadAnalyticsData());
api.on('tasks:change', () => loadAnalyticsData());
api.on('users:change', () => loadAnalyticsData());
api.on('finance:change', () => loadAnalyticsData());
api.on('issues:change', () => loadAnalyticsData());
api.on('resources:change', () => loadAnalyticsData());

setInterval(loadAnalyticsData, 30000);