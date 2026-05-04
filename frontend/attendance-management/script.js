/**
 * Attendance Management - Farmer View
 * Loads attendance data from backend API
 */

let attendanceData = [];
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const backButton = document.querySelector('.back-button');
    const filterTabs = document.querySelectorAll('.filter-tab');

    await loadAttendance();
    attachEventHandlers();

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
        const tableBody = document.querySelector('.attendance-table tbody, .attendance-list');
        if (!tableBody) return;

        tableBody.innerHTML = dataToRender.map(({ worker, attendance }) => `
            <tr class="attendance-row" data-worker-id="${worker.id}">
                <td class="worker-info">
                    <div class="worker-avatar">${getInitials(worker.name || worker.firstName)}</div>
                    <div class="worker-details">
                        <span class="worker-name">${worker.name || worker.firstName + ' ' + worker.lastName}</span>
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
                <td class="date">${formatDate(attendance?.createdAt)}</td>
                <td class="actions">
                    <button class="btn btn-secondary" onclick="viewAttendanceDetails(${worker.id})">View</button>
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

        const markAttendanceBtn = document.getElementById('markAttendanceBtn');
        const modal = document.getElementById('attendanceModal');
        const closeBtn = document.getElementById('closeAttendanceModal');
        const cancelBtn = document.getElementById('cancelAttendanceBtn');
        const saveBtn = document.getElementById('saveAttendanceBtn');
        const workerSelect = document.getElementById('workerSelect');

        if (markAttendanceBtn && modal) {
            markAttendanceBtn.addEventListener('click', function() {
                // Populate worker select
                workerSelect.innerHTML = '<option value="">Select a worker...</option>';
                const today = new Date().toISOString().split('T')[0];
                
                // Only show workers who haven't checked in today
                attendanceData.forEach(({ worker, attendance }) => {
                    if (!attendance?.checkIn) {
                        const option = document.createElement('option');
                        option.value = worker.id;
                        option.textContent = worker.name || (worker.firstName + ' ' + worker.lastName);
                        workerSelect.appendChild(option);
                    }
                });

                modal.style.display = 'block';
            });
        }

        const closeModal = () => modal.style.display = 'none';
        closeBtn?.addEventListener('click', closeModal);
        cancelBtn?.addEventListener('click', closeModal);
        window.addEventListener('click', (e) => {
            if (e.target === modal) closeModal();
        });

        saveBtn?.addEventListener('click', async function() {
            const workerId = workerSelect.value;
            if (!workerId) {
                alert('Please select a worker');
                return;
            }

            try {
                saveBtn.disabled = true;
                saveBtn.textContent = 'Saving...';
                
                await api.checkIn(parseInt(workerId));
                
                closeModal();
                await loadAttendance();
                alert('Attendance marked successfully!');
            } catch (error) {
                console.error('Failed to mark attendance:', error);
                alert('Failed to mark attendance. Please try again.');
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save Attendance';
            }
        });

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

    window.viewAttendanceDetails = function(workerId) {
        const record = attendanceData.find(a => a.worker.id === workerId);
        if (record) {
            alert(`Attendance Details:\n\nWorker: ${record.worker.name}\nCheck In: ${record.attendance?.checkIn || 'Not checked in'}\nCheck Out: ${record.attendance?.checkOut || 'Not checked out'}\nDate: ${formatDate(record.attendance?.createdAt)}`);
        }
    };

    api.on('attendance:change', () => loadAttendance());
    const farmerId = parseInt(localStorage.getItem('userId'));
    api.registerSocket('Farmer', farmerId);
});

function formatDate(date) {
    if (!date) return 'N/A';
    return new Date(date).toLocaleDateString();
}