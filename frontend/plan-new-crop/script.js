document.addEventListener('DOMContentLoaded', function() {
    // Check if user is logged in
    const userId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');
    console.log('Page load - userId:', userId, 'userRole:', userRole);
    
    if (!userId || !userRole) {
        console.log('User not logged in, redirecting to login...');
        window.location.href = '../farmer-login/index.html';
        return;
    }
    
    const form = document.getElementById('cropForm');
    const cancelBtn = document.getElementById('cancelBtn');
    const toast = document.getElementById('toast');

    // Get edit ID from URL if present
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get('edit');

    if (editId) {
        document.querySelector('.page-title').textContent = 'Edit Crop Plan';
        document.querySelector('.page-subtitle').textContent = 'Update your crop plan details';
        const submitBtn = document.querySelector('button[type="submit"]');
        submitBtn.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                <polyline points="17 21 17 13 7 13 7 21"></polyline>
                <polyline points="7 3 7 8 15 8"></polyline>
            </svg>
            Update Plan
        `;
        loadCropData(editId);
    } else {
        setMinDates();
    }

    async function loadCropData(id) {
        try {
            const crop = await api.getCrop(parseInt(id));
            if (crop) {
                document.getElementById('cropName').value = crop.name || crop.cropName || '';
                document.getElementById('cropVariety').value = crop.variety || '';
                document.getElementById('season').value = crop.season || '';
                document.getElementById('area').value = crop.area || '';
                document.getElementById('plantingDate').value = crop.sowingDate || crop.plantingDate || '';
                document.getElementById('harvestDate').value = crop.harvestDate || '';
                document.getElementById('field').value = crop.field || '';
                document.getElementById('irrigationType').value = crop.irrigationType || '';
                document.getElementById('soilType').value = crop.soilType || '';
                document.getElementById('estimatedBudget').value = crop.estimatedBudget || '';
                document.getElementById('expectedYield').value = crop.expectedYield || '';
                document.getElementById('notes').value = crop.notes || '';
            }
        } catch (error) {
            console.error('Failed to load crop for editing:', error);
            showToast('error', 'Failed to load crop data');
        }
    }


    cancelBtn.addEventListener('click', function() {
        const timestamp = new Date().getTime();
        window.location.href = `../crop-planning/index.html?t=${timestamp}`;
    });

    form.addEventListener('submit', async function(e) {
        e.preventDefault();
        clearAllErrors();

        const isValid = validateForm();

        if (isValid) {
            const formData = getFormData();
            const submitBtn = form.querySelector('button[type="submit"]');
            submitBtn.disabled = true;
            submitBtn.textContent = 'Saving...';

            try {
                await saveCrop(formData);
                showToast('success', editId ? 'Crop plan updated successfully!' : 'Crop plan created successfully!');

                setTimeout(() => {
                    const timestamp = new Date().getTime();
                    window.location.href = `../crop-planning/index.html?t=${timestamp}`;
                }, 1500);
            } catch (error) {
                console.error('Failed to save crop:', error);
                const errorMsg = error.message || 'Failed to save crop. Please check all required fields.';
                showToast('error', errorMsg);
                submitBtn.disabled = false;
                submitBtn.textContent = editId ? 'Update Plan' : 'Create Plan';
            }
        } else {
            const firstError = form.querySelector('.error');
            if (firstError) {
                firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }
        }
    });

    form.querySelectorAll('input, select, textarea').forEach(field => {
        field.addEventListener('input', function() {
            clearFieldError(this);
        });
        field.addEventListener('change', function() {
            clearFieldError(this);
        });
    });

    function setMinDates() {
        const today = new Date().toISOString().split('T')[0];
        const plantingDate = document.getElementById('plantingDate');
        plantingDate.setAttribute('min', today);

        plantingDate.addEventListener('change', function() {
            const harvestDate = document.getElementById('harvestDate');
            harvestDate.setAttribute('min', this.value);
            if (harvestDate.value && harvestDate.value <= this.value) {
                harvestDate.value = '';
            }
        });
    }

    function validateForm() {
        let isValid = true;

        if (!validateRequired('cropName', 'Crop name is required')) {
            isValid = false;
        }

        if (!validateRequired('season', 'Please select a season')) {
            isValid = false;
        }

        if (!validateNumber('area', 'Area is required', 'Area must be greater than 0')) {
            isValid = false;
        }

        if (!validateRequired('plantingDate', 'Planting date is required')) {
            isValid = false;
        }

        if (!validateRequired('harvestDate', 'Harvest date is required')) {
            isValid = false;
        }

        if (!validateRequired('field', 'Field location is required')) {
            isValid = false;
        }

        if (isValid) {
            const plantingDate = document.getElementById('plantingDate').value;
            const harvestDate = document.getElementById('harvestDate').value;

            if (harvestDate <= plantingDate) {
                showFieldError('harvestDate', 'Harvest date must be after planting date');
                isValid = false;
            }
        }

        return isValid;
    }

    function validateRequired(fieldId, message) {
        const field = document.getElementById(fieldId);
        const value = field.value.trim();

        if (!value) {
            showFieldError(fieldId, message);
            return false;
        }
        return true;
    }

    function validateNumber(fieldId, requiredMsg, invalidMsg) {
        const field = document.getElementById(fieldId);
        const value = field.value.trim();

        if (!value) {
            showFieldError(fieldId, requiredMsg);
            return false;
        }

        const num = parseFloat(value);
        if (isNaN(num) || num <= 0) {
            showFieldError(fieldId, invalidMsg);
            return false;
        }
        return true;
    }

    function showFieldError(fieldId, message) {
        const field = document.getElementById(fieldId);
        const errorEl = document.getElementById(fieldId + 'Error');

        field.classList.add('error');
        if (errorEl) {
            errorEl.textContent = message;
        }
    }

    function clearFieldError(field) {
        field.classList.remove('error');
        const errorEl = document.getElementById(field.id + 'Error');
        if (errorEl) {
            errorEl.textContent = '';
        }
    }

    function clearAllErrors() {
        form.querySelectorAll('.error').forEach(el => el.classList.remove('error'));
        form.querySelectorAll('.error-message').forEach(el => el.textContent = '');
    }

    function getFormData() {
        return {
            name: document.getElementById('cropName').value.trim(),
            variety: document.getElementById('cropVariety').value.trim(),
            season: document.getElementById('season').value,
            area: parseFloat(document.getElementById('area').value),
            sowingDate: document.getElementById('plantingDate').value,
            harvestDate: document.getElementById('harvestDate').value,
            field: document.getElementById('field').value,
            irrigationType: document.getElementById('irrigationType').value,
            soilType: document.getElementById('soilType').value,
            estimatedBudget: parseFloat(document.getElementById('estimatedBudget').value) || 0,
            expectedYield: parseFloat(document.getElementById('expectedYield').value) || 0,
            notes: document.getElementById('notes').value.trim()
        };
    }

    async function saveCrop(crop) {
        console.log('Attempting to save crop with data:', crop);
        console.log('User role:', api.getRole(), 'User ID:', api.getUserId());
        let response;
        try {
            if (editId) {
                response = await api.updateCrop(parseInt(editId), crop);
            } else {
                response = await api.createCrop(crop);
            }
            console.log('Crop saved successfully:', response);
            return response;
        } catch (error) {
            console.error('Error saving crop:', error);
            throw error;
        }
    }

    function showToast(type, message) {
        toast.className = `toast toast-${type}`;
        toast.querySelector('.toast-icon').textContent = type === 'success' ? '✓' : '✕';
        toast.querySelector('.toast-message').textContent = message;
        toast.classList.add('show');

        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }
});
