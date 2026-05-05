/**
 * Report New Issue - Farmer
 * Submits issue to backend API
 */

let isSubmitting = false;

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('issueForm');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const backBtn = document.getElementById('backBtn');

    const goBack = () => {
        window.location.href = '../farmer-issue-dashboard/index.html';
    };

    if (cancelBtn) cancelBtn.addEventListener('click', goBack);
    if (backBtn) backBtn.addEventListener('click', goBack);

    if (submitBtn) {
        submitBtn.addEventListener('click', async function() {
            if (isSubmitting) return;
            
            const title = document.getElementById('issueTitle')?.value?.trim();
            const description = document.getElementById('issueDescription')?.value?.trim();
            const category = document.getElementById('issueCategory')?.value;
            const priority = document.getElementById('issuePriority')?.value;
            const location = document.getElementById('issueLocation')?.value?.trim();

            if (!title) {
                showToast('Please enter an issue title', 'error');
                return;
            }

            if (!description || description.length < 20) {
                showToast('Please provide at least 20 characters in description', 'error');
                return;
            }

            if (!category) {
                showToast('Please select a category', 'error');
                return;
            }

            if (!priority) {
                showToast('Please select priority level', 'error');
                return;
            }

            isSubmitting = true;
            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';

            try {
                const farmerId = parseInt(localStorage.getItem('userId'), 10);
                console.log('Submitting issue:', { title, description, category, priority, location, farmerId });
                
                await api.createIssue({
                    title,
                    description,
                    category,
                    priority,
                    location,
                    farmerId: farmerId || null,
                    reportedBy: localStorage.getItem('userName') || 'Farmer'
                });

                showToast('Issue reported successfully!');
                
                setTimeout(goBack, 1500);

            } catch (error) {
                console.error('Failed to report issue:', error);
                const errorMsg = error.message || 'Please try again.';
                showToast('Failed to report issue: ' + errorMsg, 'error');
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Report';
            } finally {
                isSubmitting = false;
            }
        });
    }

    function showToast(message, type = 'success') {
        const toast = document.querySelector('.toast');
        const toastMessage = document.querySelector('.toast-message');
        
        if (toastMessage) {
            toastMessage.textContent = message;
        }
        
        if (toast) {
            toast.className = 'toast show';
            if (type === 'error') {
                toast.classList.add('error');
            }
            setTimeout(function() {
                toast.classList.remove('show');
            }, 3000);
        }
    }

    const descriptionField = document.getElementById('issueDescription');
    const charCount = document.getElementById('charCount');
    
    if (descriptionField && charCount) {
        descriptionField.addEventListener('input', function() {
            charCount.textContent = this.value.length;
        });
    }

    const userId = api.getUserId();
    if (userId) {
        api.registerSocket('Farmer', userId);
    }
});
