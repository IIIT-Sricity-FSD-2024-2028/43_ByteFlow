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
    
    await loadAttendance();
    await loadLeaveRequests();
    attachEventHandlers();
    
    async function loadLeaveRequests() {
        try {
            leaveRequests = await api.getPendingLeaves() || [];
            renderLeaveRequests();
            updateLeaveStats();
        } catch (error) {
            console.error('Failed to load leave requests:', error);
        }
    }
    
    function updateLeaveStats() {
        const leaveCountEl = document.getElementById('leaveCount');
        if (leaveCountEl) {
            leaveCountEl.textContent = leaveRequests.length;
        }
    }
    
    function renderLeaveRequests() {
        const leaveListEl = document.getElementById('leaveRequestsList');
        if (!leaveListEl) return;
        
        if (leaveRequests.length === 0) {
            leaveListEl.innerHTML = '<div class="no-leave-requests">No leave requests pending</div>';
            return;
        }
        
        leaveListEl.innerHTML = leaveRequests.map(leave => `
            <div class="leave-request-card" data-leave-id="${leave.id}">
                <div class="leave-request-info">
                    <div class="leave-request-header">
                        <span class="leave-worker-name">${leave.userName || 'Unknown Worker'}</span>
                        <span class="leave-badge">${leave.leaveType || 'Leave'}</span>
                    </div>
                    <div class="leave-details">
                        <span class="leave-detail">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/></svg>
                            ${formatDate(leave.startDate)} - ${formatDate(leave.endDate)}
                        </span>
                        <span class="leave-detail">
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                            ${leave.reason || 'No reason provided'}
                        </span>
                    </div>
                </div>
                <div class="leave-actions">
                    <button class="btn-sm btn-primary" onclick="approveLeave(${leave.id})">Approve</button>
                    <button class="btn-sm btn-danger" onclick="rejectLeave(${leave.id})">Reject</button>
                </div>
            </div>
        `).join('');
    }

    async function loadAttendance() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            api.invalidateCacheFor('/users');
            api.invalidateCacheFor('/attendance');
            
            const users = await api.getUsers();
            const userId = parseInt(localStorage.getItem('userId'));
            const workers = users.filter(u => u.role === 'Worker' && (u.assignedFarmerId === userId || !u.assignedFarmerId));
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

        tableBody.innerHTML = dataToRender.map(({ worker, attendance }) => {
            let buttonHtml = '';
            let badgeText = '';
            let badgeClass = '';

            const status = attendance?.status;

            if (status === 'pending_checkin') {
                badgeText = 'Pending Check-In';
                badgeClass = 'pending';
                buttonHtml = `
                    <button class="btn btn-primary btn-sm" onclick="approveAttendanceById(${attendance.id}, this)">Accept</button>
                    <button class="btn btn-danger btn-sm" onclick="rejectAttendanceById(${attendance.id}, this)">Reject</button>
                `;
            } else if (status === 'pending_checkout') {
                badgeText = 'Pending Checkout';
                badgeClass = 'pending';
                buttonHtml = `
                    <button class="btn btn-primary btn-sm" onclick="approveAttendanceById(${attendance.id}, this)">Accept Checkout</button>
                    <button class="btn btn-danger btn-sm" onclick="rejectAttendanceById(${attendance.id}, this)">Reject</button>
                `;
            } else if (status === 'present') {
                badgeText = 'Accepted (8h)';
                badgeClass = 'present';
                buttonHtml = `<button class="btn btn-secondary btn-sm" onclick="viewAttendanceDetails(${worker.id})">View</button>`;
            } else if (status === 'approved') {
                badgeText = 'Completed';
                badgeClass = 'present';
                buttonHtml = `<button class="btn btn-secondary btn-sm" onclick="viewAttendanceDetails(${worker.id})">View</button>`;
            } else if (status === 'rejected') {
                badgeText = 'Rejected';
                badgeClass = 'rejected';
                buttonHtml = `<button class="btn btn-secondary btn-sm" onclick="viewAttendanceDetails(${worker.id})">View</button>`;
            } else {
                badgeText = 'Absent';
                badgeClass = 'absent';
                buttonHtml = `<button class="btn btn-secondary btn-sm" onclick="viewAttendanceDetails(${worker.id})">View</button>`;
            }
            
            const hoursDisplay = (status === 'present' || status === 'approved') ? '8h' : '--';
            
            return `
            <tr class="attendance-row" data-worker-id="${worker.id}">
                <td class="worker-info">
                    <div class="worker-avatar">${getInitials(worker.name || (worker.firstName + ' ' + worker.lastName))}</div>
                    <div class="worker-details">
                        <span class="worker-name">${worker.name || (worker.firstName + ' ' + worker.lastName)}</span>
                        <span class="worker-id">ID: ${worker.id}</span>
                    </div>
                </td>
                <td class="status-cell">
                    <span class="status-badge ${badgeClass}">
                        ${badgeText}
                    </span>
                </td>
                <td class="check-in-time">${attendance?.checkIn ? formatTime(attendance.checkIn) : '--:--'}</td>
                <td class="check-out-time">${attendance?.checkOut ? formatTime(attendance.checkOut) : '--:--'}</td>
                <td class="hours-cell">${hoursDisplay}</td>
                <td class="date">${formatDate(attendance?.date || new Date())}</td>
                <td class="actions">
                    ${buttonHtml}
                </td>
            </tr>
        `;
        }).join('');
    }

    function getInitials(name) {
        if (!name) return '?';
        return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
    }

    function formatDate(date) {
        if (!date) return 'Today';
        return new Date(date).toLocaleDateString();
    }

    function formatTime(timeStr) {
        if (!timeStr) return '--:--';
        try {
            const parts = timeStr.split(':');
            let hours = parseInt(parts[0]);
            const minutes = parts[1] || '00';
            const ampm = hours >= 12 ? 'PM' : 'AM';
            hours = hours % 12 || 12;
            return `${hours}:${minutes} ${ampm}`;
        } catch(e) {
            return timeStr;
        }
    }

    function updateStats() {
        const present = attendanceData.filter(a => 
            a.attendance?.status === 'present' || 
            a.attendance?.status === 'approved' ||
            a.attendance?.status === 'pending_checkin' ||
            a.attendance?.status === 'pending_checkout'
        ).length;
        const absent = attendanceData.filter(a => 
            !a.attendance || 
            a.attendance?.status === 'absent' || 
            a.attendance?.status === 'rejected'
        ).length;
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

        filterTabs?.forEach(tab => {
            tab.addEventListener('click', function() {
                filterTabs.forEach(t => t.classList.remove('active'));
                this.classList.add('active');
                const filter = this.dataset.filter;
                
                if (filter === 'present') {
                    renderAttendance(attendanceData.filter(a => 
                        a.attendance?.status === 'present' || 
                        a.attendance?.status === 'approved'
                    ));
                } else if (filter === 'absent') {
                    renderAttendance(attendanceData.filter(a => 
                        !a.attendance || 
                        a.attendance?.status === 'absent' || 
                        a.attendance?.status === 'rejected'
                    ));
                } else {
                    renderAttendance(attendanceData);
                }
            });
        });
    }

    window.approveAttendanceById = async function(attendanceId, btn) {
        try {
            btn.disabled = true;
            btn.textContent = 'Approving...';
            
            await api.approveAttendanceById(attendanceId);
            
            api.invalidateCacheFor('/attendance/');
            
            await loadAttendance();
            
            showToast('Attendance approved! Worker received 8 hours.');
        } catch (error) {
            console.error('Failed to approve attendance:', error);
            btn.disabled = false;
            btn.textContent = 'Approve';
            showToast(error.message || 'Failed to approve attendance', 'error');
        }
    };

    window.rejectAttendanceById = async function(attendanceId, btn) {
        try {
            btn.disabled = true;
            btn.textContent = 'Rejecting...';
            
            await api.rejectAttendance(attendanceId);
            
            api.invalidateCacheFor('/attendance/');
            
            await loadAttendance();
            
            showToast('Attendance rejected. Worker will receive 0 hours.');
        } catch (error) {
            console.error('Failed to reject attendance:', error);
            btn.disabled = false;
            btn.textContent = 'Reject';
            showToast(error.message || 'Failed to reject attendance', 'error');
        }
    };
    
    window.viewAttendanceDetails = function(workerId) {
        const record = attendanceData.find(a => a.worker.id === workerId);
        if (record) {
            const status = record.attendance?.status || 'No record';
            const statusText = {
                'pending_checkin': 'Pending Check-In (Waiting for approval)',
                'present': 'Accepted (8 hours counted)',
                'rejected': 'Rejected (0 hours)',
                'pending_checkout': 'Pending Checkout (Waiting for approval)',
                'approved': 'Completed (8 hours counted)',
                'absent': 'Absent',
            };
            
            const details = [
                `Worker: ${record.worker.name || (record.worker.firstName + ' ' + record.worker.lastName)}`,
                `Check In: ${record.attendance?.checkIn ? formatTime(record.attendance.checkIn) : 'Not checked in'}`,
                `Check Out: ${record.attendance?.checkOut ? formatTime(record.attendance.checkOut) : 'Not checked out'}`,
                `Date: ${formatDate(record.attendance?.date || new Date())}`,
                `Status: ${statusText[status] || status}`,
                `Hours: ${(status === 'present' || status === 'approved') ? '8 hours' : '0 hours'}`,
                `Farmer ID: ${record.attendance?.farmerId || 'Not assigned'}`
            ].join('\n');
            dialog.info(details, { title: 'Attendance Details' });
        }
    };

    window.approveLeave = async function(leaveId) {
        const confirmed = await dialog.confirm('Approve this leave request?', {
            title: 'Approve Leave',
            confirmText: 'Approve',
            cancelText: 'Cancel'
        });
        if (!confirmed) return;
        try {
            const leave = leaveRequests.find(l => l.id === leaveId);
            await api.approveLeave(leaveId);
            showToast('Leave request approved!');
            api.emit('leave:approved', { leaveId, leaveType: leave?.leaveType });
            await loadLeaveRequests();
            await loadAttendance();
        } catch (error) {
            console.error('Failed to approve leave:', error);
            dialog.error('Failed to approve leave request', { title: 'Error' });
        }
    };

    window.rejectLeave = async function(leaveId) {
        const confirmed = await dialog.confirm('Reject this leave request?', {
            title: 'Reject Leave',
            confirmText: 'Reject',
            cancelText: 'Cancel',
            destructive: true
        });
        if (!confirmed) return;
        try {
            const leave = leaveRequests.find(l => l.id === leaveId);
            await api.rejectLeave(leaveId);
            showToast('Leave request rejected!');
            api.emit('leave:rejected', { leaveId, leaveType: leave?.leaveType });
            await loadLeaveRequests();
            await loadAttendance();
        } catch (error) {
            console.error('Failed to reject leave:', error);
            dialog.error('Failed to reject leave request', { title: 'Error' });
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
