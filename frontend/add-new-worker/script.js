document.addEventListener('DOMContentLoaded', function() {
    const firstNameInput = document.getElementById('firstName');
    const lastNameInput = document.getElementById('lastName');
    const phoneInput = document.getElementById('phoneNumber');
    const emailInput = document.getElementById('emailAddress');
    const roleSelect = document.getElementById('rolePosition');

    const cancelBtn = document.getElementById('cancelBtn');
    const confirmBtn = document.getElementById('confirmBtn');

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../worker-management-farmer/index.html';
        });
    }

    if (confirmBtn) {
        confirmBtn.addEventListener('click', async function() {
            const firstName = firstNameInput?.value.trim() || '';
            const lastName = lastNameInput?.value.trim() || '';
            const phone = phoneInput?.value.trim() || '';
            const email = emailInput?.value.trim() || '';
            const role = roleSelect?.value || '';

            let errors = [];

            console.log('First Name:', firstName);
            console.log('Last Name:', lastName);
            console.log('Phone:', phone);
            console.log('Role:', role);

            if (!firstName) {
                errors.push('First name is required');
            }

            if (!lastName) {
                errors.push('Last name is required');
            }

            if (!phone) {
                errors.push('Phone number is required');
            } else {
                const phoneRegex = /^[0-9]{10,15}$/;
                if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
                    errors.push('Please enter a valid phone number (10-15 digits)');
                }
            }

            if (email) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    errors.push('Please enter a valid email address');
                }
            }

            if (!role) {
                errors.push('Please select a role/position');
            }

            if (errors.length > 0) {
                showToast(errors.join('<br>'), 'error');
                return;
            }

            // Map frontend role to backend role
            const roleMap = {
                'Field Worker': 'Worker',
                'Irrigation Specialist': 'Worker',
                'Harvest Lead': 'Worker',
                'Pest Control': 'Worker',
                'Machinery Operator': 'Worker',
                'Supervisor': 'Supervisor',
                'Farmer': 'Farmer'
            };
            const backendRole = roleMap[role] || 'Worker';

            const newWorker = {
                name: `${firstName} ${lastName}`.trim(),
                firstName: firstName,
                lastName: lastName,
                phone: phone,
                email: email || undefined,
                role: backendRole,
                field: document.getElementById('assignedLocation')?.value || 'Field A'
            };
            
            try {
                await api.createUser(newWorker);
                showToast('Worker added successfully!', 'success');
                setTimeout(() => {
                    window.location.href = '../worker-management-farmer/index.html';
                }, 1500);
            } catch (error) {
                console.error('Failed to create worker:', error);
                showToast('Failed to add worker. Please try again.', 'error');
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

    if (firstNameInput) {
        firstNameInput.addEventListener('input', function() {
            if (this.value.trim()) {
                console.log('First Name valid:', this.value.trim());
            }
        });
    }

    if (lastNameInput) {
        lastNameInput.addEventListener('input', function() {
            if (this.value.trim()) {
                console.log('Last Name valid:', this.value.trim());
            }
        });
    }
});

function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    if (toast) {
        toast.querySelector('.toast-message').innerHTML = message;
        toast.className = `toast toast-${type} show`;
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
}