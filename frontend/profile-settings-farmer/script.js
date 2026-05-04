document.addEventListener('DOMContentLoaded', async function() {
    const userId = localStorage.getItem('userId');
    const backBtn = document.getElementById('backBtn');
    const settingsBtn = document.getElementById('settingsBtn');
    const saveBtn = document.getElementById('saveBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const changePasswordBtn = document.getElementById('changePasswordBtn');

    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    if (settingsBtn) {
        settingsBtn.addEventListener('click', () => {
            alert('Settings options would appear here');
        });
    }

    try {
        const user = await api.getUser(userId);
        if (user) {
            const fullNameInput = document.getElementById('fullName');
            const emailInput = document.getElementById('email');
            const phoneInput = document.getElementById('phone');
            const avatar = document.getElementById('avatar');

            if (fullNameInput) fullNameInput.value = user.name || 'Raman Patel';
            if (emailInput) emailInput.value = user.email || 'ramanPatel@farm.com';
            if (phoneInput) phoneInput.value = user.phone || '+91 98765 43210';
            if (avatar && user.name) {
                const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
                avatar.textContent = initials;
            }
        }
    } catch (err) {
        console.error('Failed to load profile:', err);
    }

    if (saveBtn) {
        saveBtn.addEventListener('click', async () => {
            const fullName = document.getElementById('fullName')?.value.trim();
            const email = document.getElementById('email')?.value.trim();
            const phone = document.getElementById('phone')?.value.trim();

            if (!fullName || !email || !phone) {
                alert('Please fill in all required fields');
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

                const avatar = document.getElementById('avatar');
                if (avatar && fullName) {
                    const initials = fullName.split(' ').map(n => n[0]).join('').toUpperCase();
                    avatar.textContent = initials;
                }

                alert('Changes saved successfully!');
            } catch (err) {
                console.error('Failed to save profile:', err);
                alert('Failed to save changes: ' + (err.message || 'Unknown error'));
            } finally {
                saveBtn.disabled = false;
                saveBtn.textContent = 'Save Changes';
            }
        });
    }

    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    if (changePasswordBtn) {
        changePasswordBtn.addEventListener('click', async () => {
            const currentPassword = document.getElementById('currentPassword')?.value;
            const newPassword = document.getElementById('newPassword')?.value;
            const confirmPassword = document.getElementById('confirmPassword')?.value;

            if (!currentPassword || !newPassword || !confirmPassword) {
                alert('Please fill in all password fields');
                return;
            }

            if (newPassword !== confirmPassword) {
                alert('New passwords do not match');
                return;
            }

            try {
                changePasswordBtn.disabled = true;
                changePasswordBtn.textContent = 'Updating...';

                await api.updateUser(userId, {
                    password: newPassword
                });

                alert('Password updated successfully!');

                document.getElementById('currentPassword').value = '';
                document.getElementById('newPassword').value = '';
                document.getElementById('confirmPassword').value = '';
            } catch (err) {
                console.error('Failed to update password:', err);
                alert('Failed to update password: ' + (err.message || 'Unknown error'));
            } finally {
                changePasswordBtn.disabled = false;
                changePasswordBtn.textContent = 'Update Password';
            }
        });
    }
});
