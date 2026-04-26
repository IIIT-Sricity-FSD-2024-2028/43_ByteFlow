document.addEventListener('DOMContentLoaded', function() {
    loadAnalyticsData();
});

async function loadAnalyticsData() {
    try {
        const [crops, tasks, workers, finance] = await Promise.all([
            api.getCrops(),
            api.getTasks(),
            api.getUsersByRole('Worker'),
            api.getFinanceSummary().catch(() => null)
        ]);

        const totalCrops = crops?.length || 0;
        const activeTasks = tasks?.filter(t => t.status === 'pending' || t.status === 'in-progress')?.length || 0;
        const totalWorkers = workers?.length || 0;
        const netProfit = finance?.netIncome || 0;

        document.getElementById('totalCrops').textContent = totalCrops;
        document.getElementById('activeTasks').textContent = activeTasks;
        document.getElementById('totalWorkers').textContent = totalWorkers;
        document.getElementById('netProfit').textContent = `₹${netProfit.toLocaleString('en-IN')}`;

        const totalArea = crops?.reduce((sum, c) => sum + (c.area || 0), 0) || 0;
        const completedTasks = tasks?.filter(t => t.status === 'completed')?.length || 0;
        const pendingTasks = tasks?.filter(t => t.status === 'pending')?.length || 0;

        console.log('Analytics loaded:', {
            crops: totalCrops,
            area: totalArea,
            tasks: { active: activeTasks, completed: completedTasks, pending: pendingTasks },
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

api.on('crops:change', () => loadAnalyticsData());
api.on('tasks:change', () => loadAnalyticsData());
api.on('users:change', () => loadAnalyticsData());
api.on('finance:change', () => loadAnalyticsData());

setInterval(loadAnalyticsData, 30000);