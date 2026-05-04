document.addEventListener('DOMContentLoaded', function() {
    const userRole = localStorage.getItem('userRole') || 'Supervisor';
    api.registerSocket(userRole);
    
    api.on('inspections:change', async () => {
        console.log('Inspection data changed, refreshing...');
    });
    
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
        const farm = params.get('farm');

        let farmData = {};
        
        try {
            const farmers = await api.getUsersByRole('farmer');
            if (farmers && farmers.length > 0) {
                farmers.forEach((farmer) => {
                    const key = `farm-${farmer.id}`;
                    farmData[key] = {
                        name: farmer.name ? `${farmer.name}'s Farm` : 'Unknown Farm',
                        owner: `Farmer: ${farmer.name || 'Unknown'}`,
                        area: '50 Acres',
                        lastInsp: 'Last Insp: N/A',
                        status: 'Active'
                    };
                });
            }
        } catch (error) {
            console.error('Failed to load farm data:', error);
        }

        if (Object.keys(farmData).length === 0) {
            farmName.textContent = 'No Farms Found';
            farmOwner.textContent = 'Please add farmers to the system';
            farmArea.textContent = '-';
            farmLastInsp.textContent = 'N/A';
            farmStatus.textContent = 'No Data';
            return;
        }

        let data;
        if (farm && farmData[farm]) {
            data = farmData[farm];
        } else {
            const firstKey = Object.keys(farmData)[0];
            data = farmData[firstKey];
        }

        farmName.textContent = data.name;
        farmOwner.textContent = data.owner;
        farmArea.textContent = data.area;
        farmLastInsp.textContent = data.lastInsp;
        farmStatus.textContent = data.status;

        if (data.status === 'Needs Inspection') {
            farmStatus.classList.add('needs-inspection');
        }

        const randomId = Math.floor(Math.random() * 9000) + 1000;
        inspectionId.textContent = `INS-2024-${randomId}`;

        const today = new Date().toISOString().split('T')[0];
        document.getElementById('inspectionDate').value = today;

        const params = new URLSearchParams(window.location.search);
        const farm = params.get('farm');
        if (farm && farm.startsWith('farm-')) {
            const farmerId = farm.replace('farm-', '');
            btnSuggest.onclick = function() {
                window.location.href = `../suggest-to-farmer/index.html?farm=${farm}&farmer=${farmerId}`;
            };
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

    btnCancel.addEventListener('click', function() {
        if (confirm('Are you sure you want to cancel? All unsaved changes will be lost.')) {
            window.location.href = '../supervisor-dashboard/index.html';
        }
    });

    btnDraft.addEventListener('click', async function() {
        const formData = {
            farmName: farmName.textContent,
            farmId: new URLSearchParams(window.location.search).get('farm') || 'unknown',
            inspectionDate: document.getElementById('inspectionDate').value,
            inspectorName: document.getElementById('inspectorName').value,
            score: parseInt(inspectionScore.value) || 0,
            status: 'draft'
        };

        try {
            await api.createInspection(formData);
            alert('Inspection saved as draft!');
        } catch (error) {
            console.error('Failed to save draft:', error);
            alert('Failed to save draft. Please try again.');
        }
    });

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const checkedItems = form.querySelectorAll('input[name="compliance"]:checked');

        if (checkedItems.length === 0) {
            alert('Please complete at least one compliance checklist item.');
            return;
        }

        if (!document.getElementById('inspectorName').value) {
            alert('Please enter the inspector name.');
            return;
        }

        const formData = {
            farmName: farmName.textContent,
            farmId: new URLSearchParams(window.location.search).get('farm') || 'unknown',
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

        console.log('Inspection submitted:', formData);

        try {
            await api.createInspection(formData);
            
            document.getElementById('successMessage').textContent =
                `Inspection for ${formData.farmName} submitted with score ${formData.score}%.`;
            successModal.classList.add('active');
        } catch (error) {
            console.error('Failed to submit inspection:', error);
            alert('Failed to submit inspection. Please try again.');
        }
    });

    btnViewReport.addEventListener('click', function() {
        successModal.classList.remove('active');
        window.location.href = '../report-analytics/index.html';
    });

    btnBackDashboard.addEventListener('click', function() {
        successModal.classList.remove('active');
        window.location.href = '../supervisor-dashboard/index.html';
    });

    successModal.addEventListener('click', function(e) {
        if (e.target === successModal) {
            successModal.classList.remove('active');
            window.location.href = '../supervisor-dashboard/index.html';
        }
    });
});
