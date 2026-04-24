document.addEventListener('DOMContentLoaded', function() {
    const STORAGE_KEY = 'workers_data';
    
    const params = new URLSearchParams(window.location.search);
    const workerId = params.get('id');
    
    if (!workerId) {
        alert('No worker specified');
        window.location.href = 'index.html';
        return;
    }
    
    const workers = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
    const worker = workers.find(w => w.id === parseInt(workerId));
    
    if (!worker) {
        alert('Worker not found');
        window.location.href = 'index.html';
        return;
    }
    
    document.getElementById('pageTitle').textContent = `Edit Worker - ${worker.name}`;
    
    const nameParts = worker.name.split(' ');
    const firstName = nameParts[0] || '';
    const lastName = nameParts.slice(1).join(' ') || '';
    
    document.getElementById('firstName').value = firstName;
    document.getElementById('lastName').value = lastName;
    document.getElementById('phoneNumber').value = worker.phone || '';
    document.getElementById('emailAddress').value = worker.email || '';
    document.getElementById('assignedLocation').value = worker.field || '';
    document.getElementById('workerStatus').value = worker.status || 'active';
    
    const cancelBtn = document.getElementById('cancelBtn');
    const saveBtn = document.getElementById('saveBtn');
    
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = 'index.html';
        });
    }
    
    if (saveBtn) {
        saveBtn.addEventListener('click', function() {
            const firstName = document.getElementById('firstName').value.trim();
            const lastName = document.getElementById('lastName').value.trim();
            const phone = document.getElementById('phoneNumber').value.trim();
            const email = document.getElementById('emailAddress').value.trim();
            const role = document.getElementById('rolePosition').value;
            const field = document.getElementById('assignedLocation').value.trim();
            const status = document.getElementById('workerStatus').value;
            
            let errors = [];
            
            if (!firstName) errors.push('First name is required');
            if (!lastName) errors.push('Last name is required');
            if (!phone) errors.push('Phone number is required');
            if (!role) errors.push('Please select a role/position');
            
            if (errors.length > 0) {
                alert(errors.join('\n'));
                return;
            }
            
            const workerIndex = workers.findIndex(w => w.id === parseInt(workerId));
            
            if (workerIndex !== -1) {
                workers[workerIndex].name = firstName + ' ' + lastName;
                workers[workerIndex].phone = phone;
                workers[workerIndex].email = email;
                workers[workerIndex].role = role;
                workers[workerIndex].field = field;
                workers[workerIndex].status = status;
                
                localStorage.setItem(STORAGE_KEY, JSON.stringify(workers));
                
                alert('Worker updated successfully!');
                window.location.href = 'index.html';
            }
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