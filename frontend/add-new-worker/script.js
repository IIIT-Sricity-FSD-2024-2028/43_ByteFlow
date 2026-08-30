document.addEventListener('DOMContentLoaded', function() {
    const firstNameInput = document.getElementById('firstName');
    const lastNameInput = document.getElementById('lastName');
    const phoneInput = document.getElementById('phoneNumber');
    const emailInput = document.getElementById('emailAddress');
    const roleSelect = document.getElementById('rolePosition');

    const cancelBtn = document.getElementById('cancelBtn');
    const confirmBtn = document.getElementById('confirmBtn');

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../worker-management-farmer/index.html';
        });
    }

    // --- Link Existing Worker (Direct assignment - immediate) ---
    const linkWorkerBtn = document.getElementById('linkWorkerBtn');
    const linkWorkerIdentifier = document.getElementById('linkWorkerIdentifier');
    const linkWorkerResult = document.getElementById('linkWorkerResult');

    if (linkWorkerBtn) {
        linkWorkerBtn.addEventListener('click', async function() {
            const identifier = linkWorkerIdentifier?.value.trim() || '';

            if (!identifier) {
                showToast('Please enter the worker\'s email or phone number', 'error');
                return;
            }

            linkWorkerBtn.disabled = true;
            linkWorkerBtn.textContent = 'Linking...';

            try {
                const result = await api.linkWorkerToFarmer(identifier);

                if (linkWorkerResult) {
                    linkWorkerResult.style.display = 'block';
                    linkWorkerResult.className = 'link-worker-result success';
                    linkWorkerResult.innerHTML = `
                        <div class="link-result-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#266210" stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                            </svg>
                        </div>
                        <div class="link-result-text">
                            <strong>${result.name || 'Worker'}</strong> has been linked to your farm!
                            <br><small>They can now see tasks and wages you assign to them.</small>
                        </div>
                    `;
                }

                showToast(`${result.name || 'Worker'} linked to your farm successfully!`, 'success');

                setTimeout(() => {
                    window.location.href = '../worker-management-farmer/index.html';
                }, 2500);
            } catch (error) {
                console.error('Failed to link worker:', error);

                if (linkWorkerResult) {
                    linkWorkerResult.style.display = 'block';
                    linkWorkerResult.className = 'link-worker-result error';
                    linkWorkerResult.innerHTML = `
                        <div class="link-result-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cc3636" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                        </div>
                        <div class="link-result-text">${error.message || 'Worker not found. They may need to register first.'}</div>
                    `;
                }

                linkWorkerBtn.disabled = false;
                linkWorkerBtn.textContent = 'Link Worker';
            }
        });
    }

    // --- Invite Worker (Request-based - worker must accept) ---
    const inviteWorkerBtn = document.getElementById('inviteWorkerBtn');
    const inviteWorkerIdentifier = document.getElementById('inviteWorkerIdentifier');
    const inviteWorkerResult = document.getElementById('inviteWorkerResult');

    if (inviteWorkerBtn) {
        inviteWorkerBtn.addEventListener('click', async function() {
            const identifier = inviteWorkerIdentifier?.value.trim() || '';

            if (!identifier) {
                showToast('Please enter the worker\'s email or phone number', 'error');
                return;
            }

            inviteWorkerBtn.disabled = true;
            inviteWorkerBtn.textContent = 'Sending Invitation...';

            try {
                const result = await api.inviteWorker(identifier);

                if (inviteWorkerResult) {
                    inviteWorkerResult.style.display = 'block';
                    inviteWorkerResult.className = 'link-worker-result success';
                    inviteWorkerResult.innerHTML = `
                        <div class="link-result-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#266210" stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                            </svg>
                        </div>
                        <div class="link-result-text">
                            <strong>Invitation sent!</strong>
                            <br><small>The worker will be notified and must accept before being assigned.</small>
                        </div>
                    `;
                }

                showToast('Invitation sent successfully!', 'success');
                inviteWorkerIdentifier.value = '';

                setTimeout(() => {
                    if (inviteWorkerResult) inviteWorkerResult.style.display = 'none';
                }, 5000);
            } catch (error) {
                console.error('Failed to invite worker:', error);

                if (inviteWorkerResult) {
                    inviteWorkerResult.style.display = 'block';
                    inviteWorkerResult.className = 'link-worker-result error';
                    inviteWorkerResult.innerHTML = `
                        <div class="link-result-icon">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cc3636" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
                            </svg>
                        </div>
                        <div class="link-result-text">${error.message || 'Worker not found. Please verify the email or phone number.'}</div>
                    `;
                }

                inviteWorkerBtn.disabled = false;
                inviteWorkerBtn.textContent = 'Send Invitation';
            }
        });
    }

    if (confirmBtn) {
        confirmBtn.addEventListener('click', async function() {
            const firstName = firstNameInput?.value.trim() || '';
            const lastName = lastNameInput?.value.trim() || '';
            const phone = phoneInput?.value.trim() || '';
            const email = emailInput?.value.trim() || '';
            const role = roleSelect?.value || '';

            let errors = [];

            if (!firstName) {
                errors.push('First name is required');
            }

            if (!lastName) {
                errors.push('Last name is required');
            }

            if (!phone) {
                errors.push('Phone number is required');
            } else {
                const phoneRegex = /^[0-9]{10,15}$/;
                if (!phoneRegex.test(phone.replace(/[\s+\-]/g, ''))) {
                    errors.push('Please enter a valid phone number (10-15 digits)');
                }
            }

            if (email) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(email)) {
                    errors.push('Please enter a valid email address');
                }
            }

            if (!role) {
                errors.push('Please select a role/position');
            }

            if (errors.length > 0) {
                showToast(errors.join('<br>'), 'error');
                return;
            }

            // Map frontend role options to backend role values
            // These match the actual <select> option text in index.html
            const roleMap = {
                'Farm Worker': 'Worker',
                'Supervisor': 'Supervisor',
                'Equipment Operator': 'Worker',
                'Harvesting': 'Worker',
                'Irrigation': 'Worker',
                'Security': 'Worker',
                'Manager': 'Supervisor',
                'General Helper': 'Worker'
            };
            const backendRole = roleMap[role] || 'Worker';

            const newWorker = {
                name: `${firstName} ${lastName}`.trim(),
                firstName: firstName,
                lastName: lastName,
                phone: phone.replace(/[\s+\-]/g, ''),
                email: email || undefined,
                role: backendRole,
                field: document.getElementById('assignedLocation')?.value || 'Field A'
            };

            // Disable button while submitting
            confirmBtn.disabled = true;
            confirmBtn.textContent = 'Creating...';
            
            try {
                const result = await api.createUser(newWorker);
                showToast('Worker added successfully!', 'success');

                // Show credentials modal so the farmer can share the login info
                showCredentialsModal(result);
            } catch (error) {
                console.error('Failed to create worker:', error);
                showToast(error.message || 'Failed to add worker. Please try again.', 'error');
                confirmBtn.disabled = false;
                confirmBtn.textContent = 'Add Worker';
            }
        });
    }

    // --- Credentials Modal Logic ---
    function showCredentialsModal(workerData) {
        const modal = document.getElementById('credentialsModal');
        if (!modal) return;

        const credName = document.getElementById('credName');
        const credLogin = document.getElementById('credLogin');
        const credPassword = document.getElementById('credPassword');

        if (credName) credName.textContent = workerData.name || `${workerData.firstName} ${workerData.lastName}`;
        if (credLogin) credLogin.textContent = workerData.email || workerData.phone || '—';
        if (credPassword) {
            credPassword.textContent = workerData.generatedPassword || workerData.password || '(password was set by you)';
        }

        modal.classList.add('active');
    }

    const copyCredsBtn = document.getElementById('copyCredsBtn');
    if (copyCredsBtn) {
        copyCredsBtn.addEventListener('click', function() {
            const name = document.getElementById('credName')?.textContent || '';
            const login = document.getElementById('credLogin')?.textContent || '';
            const password = document.getElementById('credPassword')?.textContent || '';

            const text = `Worker Credentials\n---\nName: ${name}\nLogin: ${login}\nPassword: ${password}\n\nLogin at: ${window.location.origin}/frontend/unified-login/index.html`;

            navigator.clipboard.writeText(text).then(() => {
                showToast('Credentials copied to clipboard!', 'success');
                copyCredsBtn.textContent = 'Copied!';
                setTimeout(() => {
                    copyCredsBtn.textContent = 'Copy Credentials';
                }, 2000);
            }).catch(() => {
                // Fallback for older browsers
                const textarea = document.createElement('textarea');
                textarea.value = text;
                document.body.appendChild(textarea);
                textarea.select();
                document.execCommand('copy');
                document.body.removeChild(textarea);
                showToast('Credentials copied to clipboard!', 'success');
            });
        });
    }

    const doneBtn = document.getElementById('doneBtn');
    if (doneBtn) {
        doneBtn.addEventListener('click', function() {
            window.location.href = '../worker-management-farmer/index.html';
        });
    }

    // Close modal on overlay click
    const credentialsModal = document.getElementById('credentialsModal');
    if (credentialsModal) {
        credentialsModal.addEventListener('click', function(e) {
            if (e.target === credentialsModal) {
                window.location.href = '../worker-management-farmer/index.html';
            }
        });
    }

    // --- Summary Sidebar Updates ---
    const addSkillBtn = document.querySelector('.add-btn');
    const skillInput = document.getElementById('skills');
    const skillsCountEl = document.querySelector('.summary-value');

    let skillsCount = 0;

    if (addSkillBtn && skillInput) {
        addSkillBtn.addEventListener('click', function() {
            const skill = skillInput.value.trim();
            if (skill) {
                skillsCount++;
                if (skillsCountEl) {
                    skillsCountEl.textContent = skillsCount;
                }
                skillInput.value = '';
            }
        });
    }

    const experienceInput = document.getElementById('experience');
    const experienceEl = document.querySelectorAll('.summary-value')[1];

    if (experienceInput && experienceEl) {
        experienceInput.addEventListener('input', function() {
            experienceEl.textContent = this.value ? this.value + ' years' : 'Not specified';
        });
    }

    const hoursInput = document.getElementById('workingHours');
    const hoursEl = document.querySelectorAll('.summary-value')[2];

    if (hoursInput && hoursEl) {
        hoursInput.addEventListener('input', function() {
            hoursEl.textContent = this.value ? this.value + ' hrs/day' : 'Not set';
        });
    }

    const contactNameInput = document.getElementById('emergencyContactName');
    const contactEl = document.querySelectorAll('.summary-value')[3];

    if (contactNameInput && contactEl) {
        contactNameInput.addEventListener('input', function() {
            contactEl.textContent = this.value.trim() ? this.value.trim() : 'Not added';
        });
    }
});