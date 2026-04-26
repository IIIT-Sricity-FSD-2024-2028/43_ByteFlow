/**
 * Worker Attendance - Personal Attendance History
 * Loads attendance data from backend API
 */

let attendanceData = [];
let workerId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    workerId = parseInt(localStorage.getItem('userId'));
    
    await loadAttendance();
    attachEventHandlers();

    async function loadAttendance() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            if (workerId) {
                attendanceData = await api.getAttendance(workerId);
                if (!attendanceData) {
                    attendanceData = [];
                }
            }
            
            renderRecords();
            updateSummary();
        } catch (error) {
            console.error('Failed to load attendance:', error);
            attendanceData = [];
            renderRecords();
        } finally {
            isLoading = false;
        }
    }

    function renderRecords(filter = 'all') {
        const recordsList = document.getElementById('recordsList');
        if (!recordsList) return;

        const records = Array.isArray(attendanceData) ? attendanceData : [];
        const filtered = filter === 'all' 
            ? records 
            : records.filter(r => (r.checkIn ? 'present' : 'absent') === filter);

        if (filtered.length === 0) {
            recordsList.innerHTML = '<div class="no-records">No attendance records found</div>';
            return;
        }

        recordsList.innerHTML = filtered.map(record => {
            const isPresent = !!record.checkIn;
            return `
                <div class="record-item ${isPresent ? 'present' : 'absent'}">
                    <div class="record-icon">
                        ${isPresent 
                          ? '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>'
                          : '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>'
                        }
                    </div>
                    <div class="record-details">
                        <span class="record-date">${formatDate(record.createdAt)}</span>
                        <span class="record-info">${record.checkIn || '--:--'} - ${record.checkOut || '--:--'}</span>
                    </div>
                    <span class="record-badge ${isPresent ? 'present' : 'absent'}">${isPresent ? 'Present' : 'Absent'}</span>
                </div>
            `;
        }).join('');
    }

    function formatDate(date) {
        if (!date) return 'Today';
        return new Date(date).toLocaleDateString('en-US', { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric' 
        });
    }

    function updateSummary() {
        const records = Array.isArray(attendanceData) ? attendanceData : [];
        const present = records.filter(r => !!r.checkIn).length;
        const absent = records.length - present;
        
        const presentEl = document.getElementById('presentCount');
        const absentEl = document.getElementById('absentCount');
        const totalEl = document.getElementById('totalHours');

        if (presentEl) presentEl.textContent = present;
        if (absentEl) absentEl.textContent = absent;
        if (totalEl) totalEl.textContent = records.length;
    }

    function attachEventHandlers() {
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', function() {
                document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                renderRecords(tab.dataset.filter);
            });
        });

        const applyLeaveBtn = document.querySelector('.apply-leave-btn');
        const modal = document.getElementById('leaveModal');
        
        if (applyLeaveBtn && modal) {
            applyLeaveBtn.addEventListener('click', function(e) {
                e.preventDefault();
                modal.classList.add('active');
            });
        }

        const closeModal = document.getElementById('closeModal');
        const cancelBtn = document.getElementById('cancelBtn');
        const submitLeave = document.getElementById('submitLeave');

        closeModal?.addEventListener('click', () => modal?.classList.remove('active'));
        cancelBtn?.addEventListener('click', () => modal?.classList.remove('active'));
        
        modal?.addEventListener('click', function(e) {
            if (e.target === modal) modal.classList.remove('active');
        });

        submitLeave?.addEventListener('click', async function() {
            const leaveType = document.getElementById('leaveType')?.value;
            const startDate = document.getElementById('startDate')?.value;
            const endDate = document.getElementById('endDate')?.value;
            const reason = document.getElementById('leaveReason')?.value;

            if (!leaveType || !startDate || !endDate || !reason) {
                showToast('Please fill in all fields', 'error');
                return;
            }

            try {
                await api.applyLeave({
                    leaveType,
                    startDate,
                    endDate,
                    reason,
                    status: 'pending'
                });
                showToast('Leave request submitted!');
                modal?.classList.remove('active');
            } catch (error) {
                console.error('Failed to submit leave:', error);
                showToast('Failed to submit leave request', 'error');
            }
        });
    }

    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }

    api.registerSocket('Worker', workerId);
    api.on('attendance:change', () => loadAttendance());
    
    setInterval(loadAttendance, 15000);
});