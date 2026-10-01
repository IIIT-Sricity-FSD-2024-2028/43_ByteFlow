let workerData = null;
let isLoading = false;

document.addEventListener('DOMContentLoaded', async function() {
    const params = new URLSearchParams(window.location.search);
    const workerId = params.get('id');
    
    if (!workerId) {
        await showToast('No worker specified');
        window.location.href = 'index.html';
        return;
    }
    
    await loadWorker(workerId);
    
    const cancelBtn = document.getElementById('cancelBtn');
    const saveBtn = document.getElementById('saveBtn');
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = 'index.html';
        });
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            saveWorker(workerId);
        });
    }
    
    const addSkillBtn = document.querySelector('.add-btn');
    const skillInput = document.getElementById('skills');
    const skillsCountEl = document.querySelector('.summary-value');

    let skillsCount = 0;

    if (addSkillBtn && skillInput) {
        addSkillBtn.addEventListener('click', function() {
            const skill = skillInput.value.trim();
            if (skill) {
                skillsCount++;
                if (skillsCountEl) {
                    skillsCountEl.textContent = skillsCount;
                }
                skillInput.value = '';
            }
        });
    }

    const experienceInput = document.getElementById('experience');
    const experienceEl = document.querySelectorAll('.summary-value')[1];

    if (experienceInput && experienceEl) {
        experienceInput.addEventListener('input', function() {
            experienceEl.textContent = this.value ? this.value + ' years' : 'Not specified';
        });
    }

    const hoursInput = document.getElementById('workingHours');
    const hoursEl = document.querySelectorAll('.summary-value')[2];

    if (hoursInput && hoursEl) {
        hoursInput.addEventListener('input', function() {
            hoursEl.textContent = this.value ? this.value + ' hrs/day' : 'Not set';
        });
    }

    const contactNameInput = document.getElementById('emergencyContactName');
    const contactEl = document.querySelectorAll('.summary-value')[3];

    if (contactNameInput && contactEl) {
        contactNameInput.addEventListener('input', function() {
            contactEl.textContent = this.value.trim() ? this.value.trim() : 'Not added';
        });
    }
});

async function loadWorker(workerId) {
    if (isLoading) return;
    isLoading = true;
    
    try {
        workerData = await api.getUser(parseInt(workerId));
        
        if (!workerData) {
            await showToast('Worker not found');
            window.location.href = 'index.html';
            return;
        }
        
        const name = workerData.name || workerData.firstName + ' ' + workerData.lastName;
        document.getElementById('pageTitle').textContent = `Edit Worker - ${name}`;
        
        const nameParts = name.split(/\s+/).filter(Boolean);
        const firstName = nameParts[0] || '';
        const lastName = nameParts.slice(1).join(' ');
        
        document.getElementById('firstName').value = firstName;
        document.getElementById('lastName').value = lastName;
        document.getElementById('phoneNumber').value = workerData.phone || workerData.phoneNumber || '';
        document.getElementById('emailAddress').value = workerData.email || '';
        document.getElementById('assignedLocation').value = workerData.field || workerData.assignedLocation || '';
        document.getElementById('workerStatus').value = workerData.status || 'active';
        
    } catch (error) {
        console.error('Failed to load worker:', error);
        await showToast('Failed to load worker. Please refresh.', 'error');
    } finally {
        isLoading = false;
    }
}

async function saveWorker(workerId) {
    const firstName = document.getElementById('firstName').value.trim();
    const lastName = document.getElementById('lastName').value.trim();
    const phone = document.getElementById('phoneNumber').value.trim();
    const email = document.getElementById('emailAddress').value.trim();
    const field = document.getElementById('assignedLocation').value.trim();
    const status = document.getElementById('workerStatus').value;
    
    let errors = [];
    
    if (!firstName) errors.push('First name is required');
    if (!lastName) errors.push('Last name is required');
    if (!phone) errors.push('Phone number is required');
    
    if (errors.length > 0) {
        await showToast(errors.join('\n'), 'error');
        return;
    }
    
    try {
        await api.updateUser(parseInt(workerId), {
            firstName,
            lastName,
            phoneNumber: phone,
            email,
            assignedLocation: field,
            status
        });
        
        await showToast('Worker updated successfully!');
        window.location.href = 'index.html';
    } catch (error) {
        console.error('Failed to update worker:', error);
        await showToast('Failed to update worker. Please try again.', 'error');
    }
}

function showToast(message, type = 'success') {
    return new Promise(resolve => {
        const existingToast = document.querySelector('.toast');
        if (existingToast) existingToast.remove();

        const toast = document.createElement('div');
        toast.className = `toast toast-${type}`;
        toast.innerHTML = `<span>${message}</span><button class="toast-close">&times;</button>`;
        document.body.appendChild(toast);

        setTimeout(() => toast.classList.add('show'), 10);
        setTimeout(() => {
            toast.classList.remove('show');
            setTimeout(() => toast.remove(), 300);
        }, 3000);

        toast.querySelector('.toast-close').addEventListener('click', () => {
            toast.remove();
            resolve();
        });

        resolve();
    });
}