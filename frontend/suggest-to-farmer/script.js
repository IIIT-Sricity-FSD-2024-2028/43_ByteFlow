document.addEventListener('DOMContentLoaded', function() {
    const userRole = localStorage.getItem('userRole') || 'Supervisor';
    api.registerSocket(userRole);

    const form = document.getElementById('suggestForm');
    const btnCancel = document.getElementById('btnCancel');
    const btnSubmit = document.getElementById('btnSubmit');
    const successModal = document.getElementById('successModal');
    const btnSendAnother = document.getElementById('btnSendAnother');
    const btnBackDashboard = document.getElementById('btnBackDashboard');

    const farmerName = document.getElementById('farmerName');
    const farmName = document.getElementById('farmName');

    const params = new URLSearch *Params(window.location.search);
    const farmId = params.get('farm');
    const farmerId = params.get('farmer');

    async function loadFarmerData() {
        try {
            const farmers = await api.getUsersByRole('farmer');
            if (farmers && farmers.length > 0) {
                const farmer = farmers.find(f => f.id.toString() === farmerId) ||
                                farmers.find(f => `farm-${f.id}` === farmId);

                if (farmer) {
                    farmerName.textContent = farmer.name || 'Unknown Farmer';
                    farmName.textContent = `${farmer.name}'s Farm` || 'Unknown Farm';
                } else {
                    farmerName.textContent = 'Farmer Not Found';
                    farmName.textContent = 'Please check the farmer ID';
                }
            } else {
                farmerName.textContent = 'No Farmers Found';
                farmName.textContent = 'Please add farmers to the system';
            }
        } catch (error) {
            console.error('Failed to load farmer data:', error);
            farmerName.textContent = 'Error Loading Farmer';
            farmName.textContent = 'Please try again later';
        }
    }

    loadFarmerData();

    btnCancel.addEventListener('click', function() {
        window.location.href = '../inspect-supervisor/index.html' + window.location.search;
    });

    form.addEventListener('submit', async function(e) {
        e.preventDefault();

        const message = document.getElementById('message').value.trim();
        const subject = document.getElementById('subject').value.trim();

        if (!message) {
            await dialog.warning('Please enter a suggestion message.', { title: 'Required' });
            return;
        }

        if (!farmerId) {
            await dialog.error('Farmer ID not found. Please go back and try again.', { title: 'Error' });
            return;
        }

        const suggestionData = {
            message: message,
            subject: subject || null,
            farmerId: parseInt(farmerId, 10)
        };

        try {
            btnSubmit.disabled = true;
            btnSubmit.textContent = 'Sending...';

            await api.createSuggestion(suggestionData);

            document.getElementById('successMessage').textContent =
                `Your suggestion has been successfully sent to ${farmerName.textContent}.`;
            successModal.classList.add('active');
        } catch (error) {
            console.error('Failed to send suggestion:', error);
            await dialog.error('Failed to send suggestion. Please try again.', { title: 'Error' });
        } finally {
            btnSubmit.disabled = false;
            btnSubmit.textContent = 'Send Suggestion';
        }
    });

    btnSendAnother.addEventListener('click', function() {
        successModal.classList.remove('active');
        form.reset();
        document.getElementById('priority').value = 'medium';
    });

    btnBackDashboard.addEventListener('click', function() {
        successModal.classList.remove('active');
        window.location.href = '../inspect-supervisor/index.html' + window.location.search;
    });

    successModal.addEventListener('click', function(e) {
        if (e.target === successModal) {
            successModal.classList.remove('active');
        }
    });
});
