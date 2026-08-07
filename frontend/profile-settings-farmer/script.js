document.addEventListener('DOMContentLoaded', async function() {
    const userId = localStorage.getItem('userId');
    const backBtn = document.getElementById('backBtn');

    if (backBtn) {
        backBtn.addEventListener('click', () => {
            window.location.href = '../farmer-dashboard/index.html';
        });
    }

    try {
        const user = await api.getUser(userId);
        if (user) {
            const fullNameEl = document.getElementById('fullName');
            const emailEl = document.getElementById('email');
            const phoneEl = document.getElementById('phone');
            const avatar = document.getElementById('avatar');

            if (fullNameEl) fullNameEl.textContent = user.name || 'Raman Patel';
            if (emailEl) emailEl.textContent = user.email || 'ramanPatel@farm.com';
            if (phoneEl) phoneEl.textContent = user.phone || '+91 98765 43210';
            if (avatar && user.name) {
                const initials = user.name.split(' ').map(n => n[0]).join('').toUpperCase();
                avatar.textContent = initials;
            }
        }
    } catch (err) {
        console.error('Failed to load profile:', err);
    }
});
