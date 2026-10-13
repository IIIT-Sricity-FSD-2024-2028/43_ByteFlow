document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('loginForm');
    const emailInput = document.getElementById('email');
    const passwordInput = document.getElementById('password');

    // Pre-fill credentials auto-created for a farmer during onboarding
    try {
        const auto = JSON.parse(localStorage.getItem('farmerAutoCredentials') || 'null');
        if (auto && auto.email) {
            if (emailInput && !emailInput.value) emailInput.value = auto.email;
            if (passwordInput && !passwordInput.value) passwordInput.value = auto.password || '';
        }
    } catch (e) { /* ignore */ }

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
                const userRole = user.role;
                
                localStorage.setItem('userId', user.id);
                localStorage.setItem('userRole', userRole);
                localStorage.setItem('userEmail', user.email);
                localStorage.setItem('userName', user.name);
                if (user.status) {
                    localStorage.setItem('userStatus', user.status);
                }
                localStorage.removeItem('farmerAutoCredentials');
                
                let redirectUrl = '../global/index.html';
                
                if (userRole === 'Farmer') {
                    if (user.farmerProfileCompleted) {
                        localStorage.setItem('farmerProfileCompleted', 'true');
                        redirectUrl = '../farmer-dashboard/index.html';
                    } else {
                        localStorage.setItem('farmerProfileCompleted', 'false');
                        redirectUrl = '../complete-farmer-profile/index.html';
                    }
                } else if (userRole === 'Worker') {
                    localStorage.setItem('assignedFarmerId', user.assignedFarmerId || '');
                    if (user.assignedFarmerId) {
                        redirectUrl = '../worker-dashboard/index.html';
                    } else {
                        redirectUrl = '../worker-farmer-selection/index.html';
                    }
                } else if (userRole === 'Supervisor') {
                    if (user.status === 'VERIFIED' || user.status === 'active') {
                        redirectUrl = '../supervisor-dashboard/index.html';
                    } else {
                        redirectUrl = '../supervisor-verification/index.html';
                    }
                } else if (userRole === 'Admin') {
                    redirectUrl = '../admin-dashboard/index.html';
                } else if (userRole === 'TechnicalAdmin') {
                    redirectUrl = '../technical-admin-dashboard/index.html';
                } else if (userRole === 'Superuser') {
                    redirectUrl = '../super-admin-dashboard/index.html';
                } else if (userRole === 'SupervisorVerificationAdmin') {
                    redirectUrl = '../verification-admin-dashboard/index.html';
                } else if (userRole === 'OperationsAdmin') {
                    redirectUrl = '../operations-admin-dashboard/index.html';
                } else if (userRole === 'MasterAdmin') {
                    redirectUrl = '../admin-role-select/index.html';
                } else if (userRole === 'Admin1') {
                    redirectUrl = '../admin-role-select/index.html';
                } else if (userRole === 'Admin2') {
                    redirectUrl = '../admin-role-select/index.html';
                } else if (userRole === 'Admin3') {
                    redirectUrl = '../admin3-dashboard/index.html';
                }
                
                showToast('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = redirectUrl;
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