document.addEventListener('DOMContentLoaded', function() {
    const farmForm = document.getElementById('farmForm');

    const storedUser = sessionStorage.getItem('registrationUser');
    if (!storedUser) {
        showToast('Please complete the first step of registration first.', 'error');
        setTimeout(() => {
            window.location.href = '../register/index.html';
        }, 1500);
        return;
    }

    const fields = {
        location: document.getElementById('location'),
        landSize: document.getElementById('landSize'),
        soilType: document.getElementById('soilType'),
        pastCrop: document.getElementById('pastCrop'),
        financialCondition: document.getElementById('financialCondition'),
        waterSupply: document.getElementById('waterSupply'),
        waterSupplyOther: document.getElementById('waterSupplyOther'),
        ownership: document.getElementById('ownership'),
        soilColour: document.getElementById('soilColour'),
        landProblem: document.getElementById('landProblem')
    };

    if (fields.waterSupply && fields.waterSupplyOther) {
        fields.waterSupply.addEventListener('change', function() {
            if (this.value === 'Other') {
                fields.waterSupplyOther.style.display = 'block';
            } else {
                fields.waterSupplyOther.style.display = 'none';
                fields.waterSupplyOther.value = '';
            }
        });
    }

    if (farmForm) {
        farmForm.addEventListener('submit', async function(e) {
            e.preventDefault();

            let errors = [];

            if (!fields.location.value.trim()) {
                errors.push('Location is required');
            }

            if (!fields.landSize.value) {
                errors.push('Please select land size');
            }

            if (!fields.soilType.value) {
                errors.push('Please select soil type');
            }

            if (!fields.pastCrop.value) {
                errors.push('Please select the general crop grown in past');
            }

            if (!fields.financialCondition.value) {
                errors.push('Please select financial condition');
            }

            if (!fields.waterSupply.value) {
                errors.push('Please select water supply');
            } else if (fields.waterSupply.value === 'Other' && !fields.waterSupplyOther.value.trim()) {
                errors.push('Please specify water supply');
            }

            if (!fields.ownership.value) {
                errors.push('Please select land ownership');
            }

            if (!fields.soilColour.value) {
                errors.push('Please select soil colour');
            }

            if (errors.length > 0) {
                showToast(errors.join('<br>'), 'error');
                return;
            }

            const farmDetails = {
                location: fields.location.value.trim(),
                landSize: fields.landSize.value,
                soilType: fields.soilType.value,
                pastCrop: fields.pastCrop.value,
                financialCondition: fields.financialCondition.value,
                waterSupply: fields.waterSupply.value === 'Other' ? fields.waterSupplyOther.value.trim() : fields.waterSupply.value,
                ownership: fields.ownership.value,
                soilColour: fields.soilColour.value,
                landProblem: fields.landProblem.value.trim() || 'None'
            };

            localStorage.setItem('farmDetails', JSON.stringify(farmDetails));

            const submitBtn = farmForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = 'Submitting...';
            }

            try {
                const userData = JSON.parse(storedUser);
                const name = userData.name || `${userData.firstName || ''} ${userData.lastName || ''}`.trim();

                const farmerData = {
                    name,
                    phone: userData.phone || '',
                    location: fields.location.value.trim(),
                    land_area: fields.landSize.value,
                    land_ownership: fields.ownership.value,
                    soil_type: fields.soilType.value,
                    water_source: fields.waterSupply.value === 'Other' ? fields.waterSupplyOther.value.trim() : fields.waterSupply.value,
                    past_crop: fields.pastCrop.value,
                    land_problem: fields.landProblem.value.trim() || 'None'
                };

                const createdFarmer = await api.createFarmer(farmerData);
                console.log('Farmer details saved:', createdFarmer || farmerData);

                if (createdFarmer && createdFarmer.id) {
                    localStorage.setItem('farmerId', createdFarmer.id.toString());
                }

                let accountCreated = true;
                try {
                    await api.register(userData);
                    console.log('Registration successful:', userData);
                } catch (regError) {
                    accountCreated = false;
                    console.error('Account creation failed:', regError);
                }

                sessionStorage.removeItem('registrationUser');

                showToast(accountCreated
                    ? 'Farmer details saved! Registration successful. Redirecting to login...'
                    : 'Farmer details saved. Redirecting to login...', 'success');

                setTimeout(() => {
                    window.location.href = '../unified-login/index.html';
                }, 1500);
            } catch (error) {
                console.error('Saving farm details failed:', error);
                showToast(error.message || 'Failed to save farm details. Please try again.', 'error');
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = 'Submit';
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
