document.addEventListener('DOMContentLoaded', function() {
    const registerForm = document.getElementById('registerForm');
    const userTypeSelect = document.getElementById('userType');
    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const phoneInput = document.getElementById('phone');
    const passwordInput = document.getElementById('password');

    if (registerForm) {
        registerForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const userType = userTypeSelect.value;
            const name = nameInput.value.trim();
            const email = emailInput.value.trim();
            const phone = phoneInput.value.trim();
            const password = passwordInput.value.trim();
            
            let errors = [];
            
            if (!userType) {
                errors.push('Please select a role');
            }
            
            if (!name) {
                errors.push('Name is required');
            }
            
            if (!email) {
                errors.push('Email is required');
            } else {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    errors.push('Please enter a valid email address');
                }
            }
            
            if (!phone) {
                errors.push('Phone number is required');
            } else {
                const phoneRegex = /^[0-9]{10,15}$/;
                if (!phoneRegex.test(phone.replace(/\s/g, ''))) {
                    errors.push('Please enter a valid phone number (10-15 digits)');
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
            
            // Map frontend role to backend role values
            const roleMap = {
                'farmer': 'Farmer',
                'supervisor': 'Supervisor',
                'worker': 'Worker',
                'Farmer': 'Farmer',
                'Supervisor': 'Supervisor',
                'Worker': 'Worker',
            };

            const nameParts = name.split(/\s+/).filter(Boolean);
            const firstName = nameParts[0] || name;
            const lastName = nameParts.slice(1).join(' ');
            const computedFullName = lastName ? `${firstName} ${lastName}`.trim() : firstName;
            
            const userData = {
                firstName,
                lastName,
                name: computedFullName,
                email,
                phone,
                password,
                role: roleMap[userType] || 'Worker'
            };

            sessionStorage.setItem('registrationUser', JSON.stringify(userData));

            const submitBtn = registerForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Creating account...';
            }

            try {
                const result = await api.register(userData);
                console.log('Registration successful:', result);
                
                showToast('Registration successful! Redirecting...', 'success');
                
                setTimeout(() => {
                    const isSupervisor = roleMap[userType] === 'Supervisor';
                    const isFarmer = roleMap[userType] === 'Farmer';
                    const user = result.user || result;
                    const token = result.accessToken || (result.data && result.data.accessToken);

                    if (user && user.id) {
                        localStorage.setItem('userId', String(user.id));
                        localStorage.setItem('userRole', user.role || (isFarmer ? 'Farmer' : 'Worker'));
                        localStorage.setItem('userEmail', user.email || '');
                        localStorage.setItem('userName', user.name || computedFullName);
                        localStorage.setItem('userStatus', user.status || 'active');
                        if (isFarmer) {
                            localStorage.setItem('farmerProfileCompleted', 'false');
                        }
                    }
                    if (token) {
                        localStorage.setItem('accessToken', token);
                    }

                    if (isSupervisor) {
                        window.location.href = '../supervisor-verification/index.html';
                    } else if (isFarmer) {
                        window.location.href = '../complete-farmer-profile/index.html';
                    } else {
                        window.location.href = '../unified-login/index.html';
                    }
                }, 1000);
            } catch (error) {
                console.error('Registration failed:', error);
                showToast(error.message || 'Registration failed. Please try again.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Register';
                }
            }
        });
    }

    const inputs = document.querySelectorAll('.form-input, .form-select');
    inputs.forEach(input => {
        input.addEventListener('focus', function() {
            this.parentElement.classList.add('focused');
        });
        
        input.addEventListener('blur', function() {
            this.parentElement.classList.remove('focused');
        });
    });
});