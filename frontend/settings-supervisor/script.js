document.addEventListener('DOMContentLoaded', async function() {
    const userId = localStorage.getItem('userId');
    const saveBtn = document.querySelector('.btn-primary');
    const cancelBtn = document.querySelector('.btn-secondary');
    const formInputs = document.querySelectorAll('.settings-form .form-input');

    try {
        const user = await api.getUser(userId);
        if (user) {
            const nameParts = (user.name || '').split(/\s+/).filter(Boolean);
            const firstName = nameParts[0] || '';
            const lastName = nameParts.slice(1).join(' ');

            const fullNameInput = document.getElementById('fullName');
            const emailInput = document.getElementById('email');
            const phoneInput = document.getElementById('phone');

            if (fullNameInput) fullNameInput.value = user.name || 'John Supervisor';
            if (emailInput) emailInput.value = user.email || 'john.supervisor@email.com';
            if (phoneInput) phoneInput.value = user.phone || '+91 9876543210';
        }
    } catch (err) {
        console.error('Failed to load profile:', err);
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async function() {
            const inputs = document.querySelectorAll('.settings-form .form-input');
            let isValid = true;

            inputs.forEach(input => {
                if (input.value.trim() === '' && !input.disabled) {
                    input.style.borderColor = '#EF4444';
                    isValid = false;
                } else {
                    input.style.borderColor = '';
                }
            });

            if (!isValid) return;

            const fullName = document.getElementById('fullName')?.value.trim();
            const email = document.getElementById('email')?.value.trim();
            const phone = document.getElementById('phone')?.value.trim();

            if (!fullName || !email || !phone) {
                await dialog.warning('Please fill in all required fields', { title: 'Required' });
                return;
            }

            try {
                saveBtn.disabled = true;
                saveBtn.textContent = 'Saving...';

                await api.updateUser(userId, {
                    name: fullName,
                    email: email,
                    phone: phone
                });

                localStorage.setItem('userName', fullName);
                localStorage.setItem('userEmail', email);

                await dialog.success('Settings saved successfully!', { title: 'Success' });
            } catch (err) {
                console.error('Failed to save settings:', err);
                await dialog.error('Failed to save settings: ' + (err.message || 'Unknown error'), { title: 'Error' });
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save Changes';
            }
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../supervisor-dashboard/index.html';
        });
    }

    formInputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.style.borderColor = '';
        });
    });

    const toggles = document.querySelectorAll('.toggle input');
    toggles.forEach(toggle => {
        toggle.addEventListener('change', function() {
            console.log('Notification setting changed:', this.checked);
        });
    });
});