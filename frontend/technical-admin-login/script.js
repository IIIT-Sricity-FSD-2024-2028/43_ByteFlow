document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) return;

    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value.trim();

        if (!email || !password) {
            dialog.warning('Email and password are required', { title: 'Required Fields' });
            return;
        }

        const submitBtn = loginForm.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = 'Signing in...';

        try {
            const response = await fetch('/api/auth/admin-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email,
                    password: password,
                    requestedRole: 'TechnicalAdmin'
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || 'Login failed');
            }

            const userData = result.data?.user;
            const token = result.data?.accessToken;
            
            if (!userData || !token) {
                throw new Error('Invalid response structure');
            }

            localStorage.setItem('userId', userData.id);
            localStorage.setItem('userRole', userData.role);
            localStorage.setItem('userEmail', userData.email);
            localStorage.setItem('userName', userData.name);
            localStorage.setItem('accessToken', token);
            if (userData.status) {
                localStorage.setItem('userStatus', userData.status);
            }

            window.location.href = '../technical-admin-dashboard/index.html';
        } catch (error) {
            dialog.error(error.message || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
            submitBtn.disabled = false;
            submitBtn.textContent = 'Sign In';
        }
    });
});