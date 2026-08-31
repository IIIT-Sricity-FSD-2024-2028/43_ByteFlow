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
            
            if (!email) {
                errors.push('Email or phone number is required');
            } else {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                const phoneRegex = /^[0-9]{10,15}$/;
                if (!emailRegex.test(email) && !phoneRegex.test(email.replace(/\s/g, ''))) {
                    errors.push('Please enter a valid email or phone number');
                }
            }
            
            if (!password) {
                errors.push('Password is required');
            } else if (password.length < 6) {
                errors.push('Password must be at least 6 characters');
            }
            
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
                console.log('Login successful:', result);
                
                const user = result.user || result;
                const validAdminRoles = ['Admin', 'Superuser', 'TechnicalAdmin', 'SupervisorVerificationAdmin', 'OperationsAdmin', 'MasterAdmin', 'Admin1', 'Admin2', 'Admin3'];
                if (!validAdminRoles.includes(user.role)) {
                    localStorage.clear();
                    throw new Error(`Access denied. You are registered as a ${user.role}, not an Admin.`);
                }
                
                const roleDashboards = {
                    'Superuser': '../super-admin-dashboard/index.html',
                    'TechnicalAdmin': '../technical-admin-dashboard/index.html',
                    'SupervisorVerificationAdmin': '../verification-admin-dashboard/index.html',
                    'OperationsAdmin': '../operations-admin-dashboard/index.html',
                    'MasterAdmin': '../super-admin-dashboard/index.html',
                    'Admin': '../admin-dashboard/index.html',
                    'Admin1': '../admin-dashboard/index.html',
                    'Admin2': '../admin-dashboard/index.html',
                    'Admin3': '../admin-dashboard/index.html'
                };
                
                const dashboardUrl = roleDashboards[user.role] || '../admin-dashboard/index.html';
                showToast('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = dashboardUrl;
                }, 1000);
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