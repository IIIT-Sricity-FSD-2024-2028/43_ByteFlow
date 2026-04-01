document.addEventListener('DOMContentLoaded', function() {
    const firstNameInput = document.querySelector('.form-card:nth-child(1) .form-input');
    const lastNameInput = document.querySelector('.form-card:nth-child(1) .form-input:nth-of-type(2)');
    const phoneInput = document.querySelector('.form-card:nth-child(1) input[type="tel"]');
    const emailInput = document.querySelector('.form-card:nth-child(1) input[type="email"]');
    const roleSelect = document.querySelector('.form-card:nth-child(2) .form-select');

    const cancelBtn = document.getElementById('cancelBtn');
    const confirmBtn = document.getElementById('confirmBtn');

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../worker-management-farmer/index.html';
        });
    }

    if (confirmBtn) {
        confirmBtn.addEventListener('click', function() {
            const firstName = firstNameInput ? firstNameInput.value.trim() : '';
            const lastName = lastNameInput ? lastNameInput.value.trim() : '';
            const phone = phoneInput ? phoneInput.value.trim() : '';
            const email = emailInput ? emailInput.value.trim() : '';
            const role = roleSelect ? roleSelect.value : '';

            let errors = [];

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

            if (!role || role === 'Select role') {
                errors.push('Please select a role/position');
            }

            if (errors.length > 0) {
                showToast(errors.join('<br>'), 'error');
                return;
            }

            showToast('Worker added successfully!', 'success');
            setTimeout(() => {
                window.location.href = '../worker-management-farmer/index.html';
            }, 1500);
        });
    }

    const addSkillBtn = document.querySelector('.add-btn');
    const skillInput = document.querySelector('.skills-input .form-input');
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

    const experienceInput = document.querySelector('.form-card:nth-child(2) input[type="number"]');
    const experienceEl = document.querySelectorAll('.summary-value')[1];

    if (experienceInput && experienceEl) {
        experienceInput.addEventListener('input', function() {
            experienceEl.textContent = this.value ? this.value + ' years' : 'Not specified';
        });
    }

    const hoursInput = document.querySelectorAll('.form-card:nth-child(2) input[type="number"]')[1];
    const hoursEl = document.querySelectorAll('.summary-value')[2];

    if (hoursInput && hoursEl) {
        hoursInput.addEventListener('input', function() {
            hoursEl.textContent = this.value ? this.value + ' hrs/day' : 'Not set';
        });
    }

    const contactNameInput = document.querySelector('.form-card:nth-child(3) .form-input');
    const contactEl = document.querySelectorAll('.summary-value')[3];

    if (contactNameInput && contactEl) {
        contactNameInput.addEventListener('input', function() {
            contactEl.textContent = this.value.trim() ? this.value.trim() : 'Not added';
        });
    }
});
