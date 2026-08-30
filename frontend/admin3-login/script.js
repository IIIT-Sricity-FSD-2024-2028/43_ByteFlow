document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');

    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            const email = emailInput.value.trim();
            const password = passwordInput.value.trim();

            let errors = [];
            if (!email) errors.push('Email or phone number is required');
            if (!password) errors.push('Password is required');

            if (errors.length > 0) {
                showToast(errors.join('<br>'), 'error');
                return;
            }

            const submitBtn = loginForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Signing in...';
            }

            try {
                const result = await api.login(email, password);
                const user = result.user || result;
                if (user.role !== 'Admin3') {
                    localStorage.clear();
                    throw new Error(`Access denied. You are registered as a ${user.role}.`);
                }
                showToast('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = '../admin3-dashboard/index.html';
                }, 600);
            } catch (error) {
                console.error('Login failed:', error);
                showToast(error.message || 'Login failed. Please check your credentials.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Login';
                }
            }
        });
    }

    const inputs = document.querySelectorAll('.form-input');
    inputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.parentElement.classList.add('focused');
        });
        input.addEventListener('blur', function() {
            this.parentElement.classList.remove('focused');
        });
    });
});