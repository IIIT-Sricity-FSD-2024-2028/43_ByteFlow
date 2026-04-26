/**
 * Supervisor Dashboard - Dynamic Farm Overview
 * Loads real data from backend API
 */

let overviewData = null;
let supervisorId = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const viewAllBtn = document.querySelector('.view-all-btn');
    const inspectBtns = document.querySelectorAll('.inspect-btn');
    const addBtn = document.querySelector('.add-btn');

    supervisorId = parseInt(localStorage.getItem('userId'));
    
    await loadOverview();
    attachEventHandlers();

    async function loadOverview() {
        if (isLoading) return;
        isLoading = true;
        
        try {
            overviewData = await api.getFarmersOverview(supervisorId);
            renderOverview();
        } catch (error) {
            console.error('Failed to load overview:', error);
            renderHardcodedFallback();
        } finally {
            isLoading = false;
        }
    }

    function renderOverview() {
        if (!overviewData) return;

        const farmsList = document.getElementById('farms-list');
        const totalFarms = document.getElementById('stat-total-farms');
        const activeFarms = document.getElementById('stat-active-farms');
        const pendingInspections = document.getElementById('stat-pending-inspections');

        if (totalFarms) totalFarms.textContent = overviewData.totalFarmers || 0;
        if (activeFarms) activeFarms.textContent = overviewData.activeCrops || 0;
        if (pendingInspections) pendingInspections.textContent = overviewData.pendingInspections || 0;

        if (farmsList && overviewData.farmers) {
            if (overviewData.farmers.length === 0) {
                farmsList.innerHTML = '<div class="no-data">No farms assigned yet</div>';
                return;
            }
            farmsList.innerHTML = overviewData.farmers.map(farm => `
                <div class="farm-item" data-farm-id="${farm.id}">
                    <div class="farm-icon">
                        <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                            <rect width="48" height="48" rx="10" fill="#EDE9FE"/>
                            <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke="#7C3AED" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
                        </svg>
                    </div>
                    <div class="farm-details">
                        <div class="farm-info-row">
                            <span class="farm-name">${farm.name || 'Unknown Farm'}</span>
                            <span class="status-badge active">Active</span>
                        </div>
                        <span class="farm-owner">Farmer: ${farm.ownerName || 'Unknown'}</span>
                        <div class="farm-meta">
                            <span class="meta-item">${farm.fieldSize || 0} Acres</span>
                            <span class="meta-item">Last Insp: ${farm.lastInspection || 'N/A'}</span>
                        </div>
                    </div>
                    <button class="inspect-btn" data-farm-id="${farm.id}">Inspect</button>
                </div>
            `).join('');

            document.querySelectorAll('.inspect-btn').forEach(btn => {
                btn.addEventListener('click', function() {
                    const farmId = this.dataset.farmId;
                    window.location.href = `../inspect-supervisor/index.html?farm=${farmId}`;
                });
            });
        }
    }

    function renderHardcodedFallback() {
        console.warn('Using empty state - API failed');
        const farmsList = document.getElementById('farms-list');
        if (farmsList) {
            farmsList.innerHTML = '<div class="no-data">Unable to load farms. Please try again later.</div>';
        }
    }

    function attachEventHandlers() {
        if (viewAllBtn) {
            viewAllBtn.addEventListener('click', function() {
                const farmsList = document.querySelector('.farms-list');
                const isExpanded = farmsList.classList.toggle('expanded');
                viewAllBtn.classList.toggle('expanded', isExpanded);
                viewAllBtn.textContent = isExpanded ? 'Show Less' : 'View All';
            });
        }

        inspectBtns.forEach(btn => {
            btn.addEventListener('click', function() {
                const farmItem = this.closest('.farm-item');
                if (farmItem) {
                    const farmId = farmItem.dataset.farmId;
                    window.location.href = `../inspect-supervisor/index.html?farm=${farmId}`;
                }
            });
        });

        if (addBtn) {
            addBtn.addEventListener('click', function() {
                const modal = document.getElementById('addTaskModal');
                if (modal) {
                    modal.classList.add('active');
                }
            });
        }

        const closeModal = document.getElementById('closeModal');
        const addTaskModal = document.getElementById('addTaskModal');
        const addTaskForm = document.getElementById('addTaskForm');

        if (closeModal) {
            closeModal.addEventListener('click', function() {
                addTaskModal?.classList.remove('active');
                document.body.style.overflow = '';
            });
        }

        if (addTaskForm) {
            addTaskForm.addEventListener('submit', async function(e) {
                e.preventDefault();
                const taskData = {
                    title: document.getElementById('taskTitle')?.value,
                    priority: document.getElementById('taskPriority')?.value,
                    status: 'pending'
                };
                
                try {
                    await api.createTask(taskData);
                    showToast('Task created successfully!');
                    addTaskModal?.classList.remove('active');
                    await loadOverview();
                } catch (error) {
                    console.error('Failed to create task:', error);
                    showToast('Failed to create task', 'error');
                }
            });
        }

        if (addTaskModal) {
            addTaskModal.addEventListener('click', function(e) {
                if (e.target === addTaskModal) {
                    addTaskModal.classList.remove('active');
                    document.body.style.overflow = '';
                }
            });
        }

        document.addEventListener('keydown', function(e) {
            if (e.key === 'Escape' && addTaskModal?.classList.contains('active')) {
                addTaskModal.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    }

    function showToast(message, type = 'success') {
        const toast = document.querySelector('.toast');
        if (toast) {
            toast.textContent = message;
            toast.classList.add('show');
            setTimeout(() => toast.classList.remove('show'), 3000);
        }
    }

    api.registerSocket('Supervisor', supervisorId);
    api.on('users:change', () => loadOverview());
    api.on('tasks:change', () => loadOverview());
    api.on('issues:change', () => loadOverview());

    setInterval(loadOverview, 30000);
});