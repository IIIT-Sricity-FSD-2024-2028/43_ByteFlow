document.addEventListener('DOMContentLoaded', function() {
    const userRole = localStorage.getItem('userRole') || 'Supervisor';
    api.registerSocket(userRole);
    
    const form = document.getElementById('inspectionForm');
    const btnCancel = document.getElementById('btnCancel');
    const btnDraft = document.getElementById('btnDraft');
    const btnSubmit = document.getElementById('btnSubmit');
    const inspectionScore = document.getElementById('inspectionScore');
    const scoreValue = document.getElementById('scoreValue');
    const followUpRequired = document.getElementById('followUpRequired');
    const followUpDateGroup = document.getElementById('followUpDateGroup');
    const uploadArea = document.getElementById('uploadArea');
    const photoUpload = document.getElementById('photoUpload');
    const photoPreview = document.getElementById('photoPreview');
    const successModal = document.getElementById('successModal');
    const btnSuggest = document.getElementById('btnSuggest');
    const btnViewReport = document.getElementById('btnViewReport');
    const btnBackDashboard = document.getElementById('btnBackDashboard');

    const farmName = document.getElementById('farmName');
    const farmOwner = document.getElementById('farmOwner');
    const farmArea = document.getElementById('farmArea');
    const farmLastInsp = document.getElementById('farmLastInsp');
    const farmStatus = document.getElementById('farmStatus');
    const inspectionId = document.getElementById('inspectionId');

    async function loadFarmData() {
        const params = new URLSearchParams(window.location.search);
        const farmParam = params.get('farm');

        if (!farmParam || farmParam === 'undefined') {
            farmName.textContent = 'No Farm Selected';
            farmOwner.textContent = 'Please select a farm from the dashboard';
            farmArea.textContent = '-';
            farmLastInsp.textContent = 'N/A';
            farmStatus.textContent = 'No Data';
            return;
        }

        let farmerId;
        if (farmParam.startsWith('farm-')) {
            farmerId = farmParam.replace('farm-', '');
        } else {
            farmerId = farmParam;
        }

        try {
            const farmer = await api.getUser(farmerId);
            if (!farmer) {
                farmName.textContent = 'Farm Not Found';
                farmOwner.textContent = 'Invalid farm ID';
                return;
            }

            farmName.textContent = `${farmer.name}'s Farm`;
            farmOwner.textContent = `Farmer: ${farmer.name}`;
            farmArea.textContent = '50 Acres';
            farmLastInsp.textContent = 'Last Insp: N/A';
            farmStatus.textContent = 'Active';
            farmStatus.classList.remove('needs-inspection');

            const randomId = Math.floor(Math.random() * 9000) + 1000;
            inspectionId.textContent = `INS-2024-${randomId}`;

            const today = new Date().toISOString().split('T')[0];
            document.getElementById('inspectionDate').value = today;

            if (btnSuggest) {
            }

        } catch (error) {
            console.error('Failed to load farm data:', error);
            farmName.textContent = 'Error Loading Farm';
            farmOwner.textContent = 'Please try again';
        }
    }

    loadFarmData();

    inspectionScore.addEventListener('input', function() {
        scoreValue.textContent = this.value;
    });

    followUpRequired.addEventListener('change', function() {
        followUpDateGroup.style.display = this.value === 'yes' ? 'flex' : 'none';
    });

    uploadArea.addEventListener('click', function() {
        photoUpload.click();
    });

    uploadArea.addEventListener('dragover', function(e) {
        e.preventDefault();
        this.style.borderColor = '#7C3AED';
        this.style.background = '#F5F3FF';
    });

    uploadArea.addEventListener('dragleave', function() {
        this.style.borderColor = '#E2E8F0';
        this.style.background = '#F8FAFC';
    });

    uploadArea.addEventListener('drop', function(e) {
        e.preventDefault();
        this.style.borderColor = '#E2E8F0';
        this.style.background = '#F8FAFC';
        handleFiles(e.dataTransfer.files);
    });

    photoUpload.addEventListener('change', function() {
        handleFiles(this.files);
    });

    function handleFiles(files) {
        for (const file of files) {
            if (file.type.startsWith('image/')) {
                const reader = new FileReader();
                reader.onload = function(e) {
                    const img = document.createElement('img');
                    img.src = e.target.result;
                    photoPreview.appendChild(img);
                };
                reader.readAsDataURL(file);
            }
        }
    }

    btnCancel.addEventListener('click', async function() {
        const confirmed = await dialog.confirm('Are you sure you want to cancel? All unsaved changes will be lost.', {
            title: 'Cancel Inspection',
            confirmText: 'Yes, Cancel',
            cancelText: 'Continue Editing',
            destructive: true
        });
        if (confirmed) {
            window.location.href = '../supervisor-dashboard/index.html';
        }
    });

    if (btnDraft) {
        btnDraft.addEventListener('click', async function() {
            const params = new URLSearchParams(window.location.search);
            const farmParam = params.get('farm');
            let farmerId = '';
            if (farmParam) {
                farmerId = farmParam.startsWith('farm-') ? farmParam.replace('farm-', '') : farmParam;
            }

            const formData = {
                farmName: farmName.textContent,
                farmId: farmerId,
                inspectionDate: document.getElementById('inspectionDate').value,
                inspectorName: document.getElementById('inspectorName').value,
                score: parseInt(inspectionScore.value) || 0,
                status: 'draft'
            };

            try {
                await api.createInspection(formData);
                await dialog.success('Inspection saved as draft!', { title: 'Saved' });
            } catch (error) {
                console.error('Failed to save draft:', error);
                await dialog.error('Failed to save draft. Please try again.', { title: 'Error' });
            }
        });
    }

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const checkedItems = form.querySelectorAll('input[name="compliance"]:checked');

        if (checkedItems.length === 0) {
            await dialog.warning('Please complete at least one compliance checklist item.', { title: 'Required' });
            return;
        }

        if (!document.getElementById('inspectorName').value) {
            await dialog.warning('Please enter the inspector name.', { title: 'Required' });
            return;
        }

        const params = new URLSearchParams(window.location.search);
        const farmParam = params.get('farm');
        let farmerId = '';
        if (farmParam) {
            farmerId = farmParam.startsWith('farm-') ? farmParam.replace('farm-', '') : farmParam;
        }

        const formData = {
            farmName: farmName.textContent,
            farmId: farmerId,
            inspectionDate: document.getElementById('inspectionDate').value,
            inspectorName: document.getElementById('inspectorName').value,
            weather: document.getElementById('weather').value,
            inspectionType: document.getElementById('inspectionType').value,
            score: parseInt(inspectionScore.value) || 0,
            complianceItems: Array.from(checkedItems).map(cb => cb.value),
            observations: document.getElementById('observations').value,
            recommendations: document.getElementById('recommendations').value,
            followUpRequired: followUpRequired.value,
            followUpDate: followUpRequired.value === 'yes' ? document.getElementById('followUpDate').value : null,
            priority: document.getElementById('priority').value,
            submittedAt: new Date().toISOString(),
            status: 'completed'
        };

        const loadingOverlay = document.getElementById('loadingOverlay');
        btnSubmit.disabled = true;
        btnCancel.disabled = true;
        if (loadingOverlay) loadingOverlay.classList.add('active');

        try {
            const result = await api.createInspection(formData);
            
            // Update farmer's last inspection date
            if (farmerId) {
                try {
                    await api.updateUser(farmerId, {
                        lastInspection: new Date().toISOString().split('T')[0]
                    });
                } catch (e) {
                    console.warn('Failed to update farmer inspection date:', e);
                }
            }
            
            // Emit socket event to refresh dashboard
            try {
                await api.ensureSocketConnected();
                api.emit('inspections:change', {
                    action: 'create',
                    data: result,
                    farmerId: farmerId
                });
            } catch (e) {
                console.log('Socket notification failed, dashboard will sync via polling');
            }
            
            if (loadingOverlay) loadingOverlay.classList.remove('active');
            btnSubmit.disabled = false;
            btnCancel.disabled = false;
            
            document.getElementById('successMessage').textContent =
                `Inspection for ${formData.farmName} submitted with score ${formData.score}%.`;
            successModal.classList.add('active');
        } catch (error) {
            console.error('Failed to submit inspection:', error);
            if (loadingOverlay) loadingOverlay.classList.remove('active');
            btnSubmit.disabled = false;
            btnCancel.disabled = false;
            await dialog.error('Failed to submit inspection. Please try again.', { title: 'Error' });
        }
    });

    btnViewReport.addEventListener('click', function() {
        successModal.classList.remove('active');
        window.location.href = '../report-analytics/index.html';
    });

    btnBackDashboard.addEventListener('click', function() {
        successModal.classList.remove('active');
        window.location.href = '../supervisor-dashboard/index.html?refreshed=' + Date.now();
    });

    successModal.addEventListener('click', function(e) {
        if (e.target === successModal) {
            successModal.classList.remove('active');
            window.location.href = '../supervisor-dashboard/index.html?refreshed=' + Date.now();
        }
    });

    const suggestionModal = document.getElementById('suggestionModal');
    const closeSuggestionModal = document.getElementById('closeSuggestionModal');
    const cancelSuggestion = document.getElementById('cancelSuggestion');
    const sendSuggestionBtn = document.getElementById('sendSuggestion');

    if (btnSuggest) {
        btnSuggest.addEventListener('click', function() {
            const params = new URLSearchParams(window.location.search);
            const farmParam = params.get('farm');
            if (!farmParam || farmParam === 'undefined') {
                dialog.warning('No farm selected. Please select a farm first.', { title: 'No Farm Selected' });
                return;
            }
            suggestionModal.classList.add('active');
        });
    }

    if (closeSuggestionModal) {
        closeSuggestionModal.addEventListener('click', function() {
            suggestionModal.classList.remove('active');
        });
    }

    if (cancelSuggestion) {
        cancelSuggestion.addEventListener('click', function() {
            suggestionModal.classList.remove('active');
        });
    }

    if (sendSuggestionBtn) {
        sendSuggestionBtn.addEventListener('click', async function() {
            const params = new URLSearchParams(window.location.search);
            const farmParam = params.get('farm');
            let farmerId;
            if (farmParam) {
                farmerId = farmParam.startsWith('farm-') ? farmParam.replace('farm-', '') : farmParam;
            }

            if (!farmerId) {
                await dialog.warning('No farm selected. Cannot send suggestion.', { title: 'No Farm Selected' });
                return;
            }

            const subject = document.getElementById('suggestionSubject')?.value.trim() || '';
            const message = document.getElementById('suggestionMessage')?.value.trim();

            if (!message) {
                await dialog.warning('Please enter a suggestion message.', { title: 'Required' });
                return;
            }

            try {
                await api.createSuggestion({
                    farmerId: parseInt(farmerId),
                    subject: subject,
                    message: message
                });
                await dialog.success('Suggestion sent successfully!', { title: 'Sent' });
                document.getElementById('suggestionSubject').value = '';
                document.getElementById('suggestionMessage').value = '';
                suggestionModal.classList.remove('active');
            } catch (error) {
                console.error('Failed to send suggestion:', error);
                await dialog.error('Failed to send suggestion. Please try again.', { title: 'Error' });
            }
        });
    }

    if (suggestionModal) {
        suggestionModal.addEventListener('click', function(e) {
            if (e.target === suggestionModal) {
                suggestionModal.classList.remove('active');
            }
        });
    }
});
