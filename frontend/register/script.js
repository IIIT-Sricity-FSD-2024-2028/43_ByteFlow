document.addEventListener('DOMContentLoaded', function() {
    const registerForm = document.getElementById('registerForm');
    const userTypeSelect = document.getElementById('userType');
    const nameInput = document.getElementById('name');
    const emailInput = document.getElementById('email');
    const phoneInput = document.getElementById('phone');
    const passwordInput = document.getElementById('password');

    if (registerForm) {
        registerForm.addEventListener('submit', function(e) {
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
            
            console.log('Registration attempt:', { userType, name, email, phone });
            
            const userData = {
                name,
                email,
                phone,
                password,
                role: userType
            };
            
            api.createUser(userData).then(result => {
                console.log('User created:', result);
                showToast('Registration successful! Redirecting to login...', 'success');
                setTimeout(() => {
                    window.location.href = redirectUrl;
                }, 2000);
            }).catch(error => {
                console.error('Registration failed:', error);
                showToast('Registration failed. Please try again.', 'error');
            });
            
            let redirectUrl = '../farmer-login/index.html';
            if (userType === 'supervisor') {
                redirectUrl = '../supervisor-login/index.html';
            } else if (userType === 'worker') {
                redirectUrl = '../worker-login/index.html';
            }
            
            showToast('Registration successful! Redirecting to login...', 'success');
            setTimeout(() => {
                window.location.href = redirectUrl;
            }, 2000);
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