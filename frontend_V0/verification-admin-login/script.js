document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    if (!loginForm) {
        console.error('Login form not found');
        return;
    }

    loginForm.addEventListener('submit', async function(e) {
        e.preventDefault();
        console.log('Form submitted');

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
            console.log('Sending login request...');
            const response = await fetch('/api/auth/admin-login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: email,
                    password: password,
                    requestedRole: 'SupervisorVerificationAdmin'
                })
            });

            console.log('Response status:', response.status);
            const result = await response.json();
            console.log('Full Response:', JSON.stringify(result));

            if (!response.ok) {
                throw new Error(result.message || 'Login failed');
            }

            // API wraps response in result.data - extract correctly
            const userData = result.data?.user;
            const token = result.data?.accessToken;
            
            if (!userData || !token) {
                throw new Error('Invalid response structure');
            }
            
            console.log('User data:', userData);
            console.log('Token:', token.substring(0, 20) + '...');

            // Store auth data
            localStorage.setItem('userId', userData.id);
            localStorage.setItem('userRole', userData.role);
            localStorage.setItem('userEmail', userData.email);
            localStorage.setItem('userName', userData.name);
            localStorage.setItem('accessToken', token);
            if (userData.status) {
                localStorage.setItem('userStatus', userData.status);
            }

            console.log('Stored in localStorage, redirecting...');
            await dialog.success('Login successful! Redirecting...', { title: 'Success' });
            window.location.href = '../verification-admin-dashboard/index.html';
        } catch (error) {
            console.error('Login error:', error);
            dialog.error(error.message || 'Login failed. Please check your credentials.', { title: 'Login Failed' });
            submitBtn.disabled = false;
            submitBtn.textContent = 'Sign In';
        }
    });
});