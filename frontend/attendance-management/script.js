/**
 * Attendance Management - Farmer View
 * Loads attendance data and leave requests from backend API
 */

let attendanceData = [];
let leaveRequests = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backButton = document.querySelector('.back-button');
    const filterTabs = document.querySelectorAll('.filter-tab');
    const refreshBtn = document.getElementById('refreshBtn');
    
    await loadAttendance();
    await loadLeaveRequests();
    attachEventHandlers();
    
    async function loadLeaveRequests() {
        try {
            leaveRequests = await api.getPendingLeaves() || [];
            renderLeaveRequests();
        } catch (error) {
            console.error('Failed to load leave requests:', error);
        }
    }
    
    function renderLeaveRequests() {
        const tableBody = document.querySelector('.attendance-table tbody');
        if (!tableBody) return;
        
        // Remove existing leave request rows
        tableBody.querySelectorAll('.leave-row').forEach(row => row.remove());
        
        // Add leave requests at the top
        leaveRequests.forEach(leave => {
            const tr = document.createElement('tr');
            tr.className = 'leave-row';
            tr.innerHTML = `
                <td class="worker-info">
                    <div class="worker-avatar">${getInitials(leave.userName || '?')}</div>
                    <div class="worker-details">
                        <span class="worker-name">${leave.userName || 'Unknown'}</span>
                        <span class="worker-id">Leave Request</span>
                    </div>
                </td>
                <td class="status-cell">
                    <span class="status-badge pending">Leave Pending</span>
                </td>
                <td class="check-in-time">${leave.startDate || '--'}</td>
                <td class="check-out-time">${leave.endDate || '--'}</td>
                <td class="date">${leave.leaveType || 'N/A'}</td>
                <td class="actions">
                    <button class="btn btn-primary btn-sm" onclick="approveLeave(${leave.id})">Approve</button>
                    <button class="btn btn-secondary btn-sm" onclick="rejectLeave(${leave.id})">Reject</button>
                </td>
            `;
            tableBody.insertBefore(tr, tableBody.firstChild);
        });
    }

    async function loadAttendance() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            const users = await api.getUsers();
            const workers = users.filter(u => u.role === 'Worker');
            const today = new Date().toISOString().split('T')[0];
            
            const allAttendance = await api.getAttendanceByDate(today);
            const attendanceMap = new Map(allAttendance.map(a => [a.userId, a]));
            
            attendanceData = workers.map(worker => ({
                worker,
                attendance: attendanceMap.get(worker.id) || null
            }));
            
            renderAttendance();
            updateStats();
        } catch (error) {
            console.error('Failed to load attendance:', error);
        } finally {
            isLoading = false;
        }
    }

    function renderAttendance(dataToRender = attendanceData) {
        const tableBody = document.querySelector('.attendance-table tbody');
        if (!tableBody) return;

        tableBody.innerHTML = dataToRender.map(({ worker, attendance }) => `
            <tr class="attendance-row" data-worker-id="${worker.id}">
                <td class="worker-info">
                    <div class="worker-avatar">${getInitials(worker.name || (worker.firstName + ' ' + worker.lastName))}</div>
                    <div class="worker-details">
                        <span class="worker-name">${worker.name || (worker.firstName + ' ' + worker.lastName)}</span>
                        <span class="worker-id">ID: ${worker.id}</span>
                    </div>
                </td>
                <td class="status-cell">
                    <span class="status-badge ${attendance?.checkIn ? 'present' : 'absent'}">
                        ${attendance?.checkIn ? 'Present' : 'Absent'}
                    </span>
                </td>
                <td class="check-in-time">${attendance?.checkIn || '--:--'}</td>
                <td class="check-out-time">${attendance?.checkOut || '--:--'}</td>
                <td class="date">${formatDate(attendance?.date || new Date())}</td>
                <td class="actions">
                    ${!attendance?.checkIn ? 
                        `<button class="btn btn-primary btn-sm" onclick="markAttendance(${worker.id})">Mark Present</button>` :
                        `<button class="btn btn-secondary btn-sm" onclick="viewAttendanceDetails(${worker.id})">View</button>`
                    }
                </td>
            </tr>
        `).join('');
    }

    function getInitials(name) {
        if (!name) return '?';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    function formatDate(date) {
        if (!date) return 'Today';
        return new Date(date).toLocaleDateString();
    }

    function updateStats() {
        const present = attendanceData.filter(a => a.attendance?.checkIn).length;
        const absent = attendanceData.filter(a => !a.attendance?.checkIn).length;
        const total = attendanceData.length;

        const presentEl = document.getElementById('presentCount');
        const absentEl = document.getElementById('absentCount');
        const totalEl = document.getElementById('totalCount');

        if (presentEl) presentEl.textContent = present;
        if (absentEl) absentEl.textContent = absent;
        if (totalEl) totalEl.textContent = total;
    }

    function attachEventHandlers() {
        if (backButton) {
            backButton.addEventListener('click', function() {
                window.location.href = '../farmer-dashboard/index.html';
            });
        }

        if (refreshBtn) {
            refreshBtn.addEventListener('click', () => loadAttendance());
        }

        filterTabs?.forEach(tab => {
            tab.addEventListener('click', function() {
                filterTabs.forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                const filter = this.dataset.filter;
                
                if (filter === 'present') {
                    renderAttendance(attendanceData.filter(a => a.attendance?.checkIn));
                } else if (filter === 'absent') {
                    renderAttendance(attendanceData.filter(a => !a.attendance?.checkIn));
                } else {
                    renderAttendance(attendanceData);
                }
            });
        });
    }

    window.markAttendance = async function(workerId) {
        try {
            const btn = event.target;
            btn.disabled = true;
            btn.textContent = '...';
            
            await api.checkIn({ userId: workerId });
            await loadAttendance();
        } catch (error) {
            console.error('Failed to mark attendance:', error);
            alert('Failed to mark attendance. Please try again.');
        }
    };

    window.viewAttendanceDetails = function(workerId) {
        const record = attendanceData.find(a => a.worker.id === workerId);
        if (record) {
            alert(`Attendance Details:\n\nWorker: ${record.worker.name || (record.worker.firstName + ' ' + record.worker.lastName)}\nCheck In: ${record.attendance?.checkIn || 'Not checked in'}\nCheck Out: ${record.attendance?.checkOut || 'Not checked out'}\nDate: ${formatDate(record.attendance?.date || new Date())}`);
        }
    };

    window.approveLeave = async function(leaveId) {
        if (!confirm('Approve this leave request?')) return;
        try {
            await api.approveLeave(leaveId);
            showToast('Leave request approved!');
            await loadLeaveRequests();
        } catch (error) {
            console.error('Failed to approve leave:', error);
            alert('Failed to approve leave request');
        }
    };

    window.rejectLeave = async function(leaveId) {
        if (!confirm('Reject this leave request?')) return;
        try {
            await api.rejectLeave(leaveId);
            showToast('Leave request rejected!');
            await loadLeaveRequests();
        } catch (error) {
            console.error('Failed to reject leave:', error);
            alert('Failed to reject leave request');
        }
    };

    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.textContent = message;
        document.body.appendChild(toast);
        setTimeout(() => toast.remove(), 3000);
    }

    api.on('attendance:change', () => loadAttendance());
    api.on('leaves:change', () => {
        loadAttendance();
        loadLeaveRequests();
    });
    const farmerId = parseInt(localStorage.getItem('userId'));
    if (farmerId) {
        api.registerSocket('Farmer', farmerId);
    }
});
