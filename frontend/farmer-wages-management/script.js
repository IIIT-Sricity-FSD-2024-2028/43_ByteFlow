document.addEventListener('DOMContentLoaded', function() {
    loadWagesData();
});

async function loadWagesData() {
    const workersList = document.getElementById('workersList');
    const now = new Date();
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
                       'July', 'August', 'September', 'October', 'November', 'December'];
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    document.getElementById('currentMonth').textContent = `${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    document.getElementById('sectionTitle').textContent = `All Workers Wages - ${monthNames[now.getMonth()]} ${now.getFullYear()}`;
    
    try {
        const workers = await api.getUsersByRole('Worker');
        
        if (workers.length === 0) {
            workersList.innerHTML = '<div class="no-data">No workers found.</div>';
            return;
        }
        
        let allWages = [];
        for (const worker of workers) {
            try {
                const wages = await api.getWages(worker.id);
                if (wages && wages.length > 0) {
                    wages.forEach(w => {
                        w.workerName = worker.name;
                        w.workerId = worker.id;
                    });
                    allWages = allWages.concat(wages);
                }
            } catch (e) {
                console.warn(`Failed to load wages for worker ${worker.id}:`, e);
            }
        }
        
        const monthWages = allWages.filter(w => w.month === currentMonth);
        
        const totalWages = monthWages.reduce((sum, w) => sum + (w.totalAmount || 0), 0);
        const totalHours = monthWages.reduce((sum, w) => sum + (w.hoursWorked || 0), 0);
        const avgRate = monthWages.length > 0 ? totalWages / totalHours : 0;
        
        document.getElementById('totalWages').textContent = `₹${totalWages.toLocaleString('en-IN')}`;
        document.getElementById('workerCount').textContent = workers.length;
        document.getElementById('summaryWorkers').textContent = workers.length;
        document.getElementById('summaryHours').textContent = `${Math.round(totalHours)} hrs`;
        document.getElementById('summaryAvgRate').textContent = `₹${Math.round(avgRate)}`;
        document.getElementById('summaryTotal').textContent = `₹${totalWages.toLocaleString('en-IN')}`;
        
        if (allWages.length === 0) {
            workersList.innerHTML = '<div class="no-data">No wage records found. Calculate wages for workers first.</div>';
            return;
        }
        
        workersList.innerHTML = allWages.map(wage => {
            const wageMonth = new Date(wage.month + '-01');
            const wageMonthName = monthNames[wageMonth.getMonth()];
            const statusClass = wage.paymentStatus === 'paid' ? 'paid' : 'pending';
            
            return `
                <div class="worker-card">
                    <div class="worker-info">
                        <div class="worker-details">
                            <h3 class="worker-name">${wage.workerName || 'Worker ' + wage.userId}</h3>
                            <span class="worker-period">${wageMonthName} ${wageMonth.getFullYear()}</span>
                        </div>
                        <span class="status-badge ${statusClass}">${wage.paymentStatus || 'pending'}</span>
                    </div>
                    <div class="worker-stats">
                        <div class="stat-item">
                            <span class="stat-label">Hours Worked</span>
                            <span class="stat-value">${Math.round(wage.hoursWorked || 0)} hrs</span>
                        </div>
                        <div class="stat-item">
                            <span class="stat-label">Rate/Hour</span>
                            <span class="stat-value">₹${wage.dailyRate || 0}</span>
                        </div>
                        <div class="stat-item total">
                            <span class="stat-label">Total Amount</span>
                            <span class="stat-value">₹${(wage.totalAmount || 0).toLocaleString('en-IN')}</span>
                        </div>
                    </div>
                </div>
            `;
        }).join('');
        
    } catch (error) {
        console.error('Failed to load wages data:', error);
        workersList.innerHTML = '<div class="error">Failed to load wages. Please try again.</div>';
    }
}

api.on('wages:change', () => {
    loadWagesData();
});

setInterval(() => {
    loadWagesData();
}, 30000);