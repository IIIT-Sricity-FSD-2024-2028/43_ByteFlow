/**
 * Report New Issue - Worker
 * Submits issue to backend API
 */

let isSubmitting = false;

document.addEventListener('DOMContentLoaded', function() {
    const form = document.getElementById('issueForm');
    const submitBtn = document.getElementById('submitBtn');
    const cancelBtn = document.getElementById('cancelBtn');
    const backBtn = document.getElementById('backBtn');

    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../worker-dashboard/index.html';
        });
    }

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../worker-dashboard/index.html';
        });
    }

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
                await api.createIssue({
                    title,
                    description,
                    category,
                    priority,
                    location,
                    status: 'open'
                });

                showToast('Issue reported successfully!');
                
                setTimeout(function() {
                    window.location.href = '../worker-dashboard/my-reported-issues/index.html';
                }, 1500);

            } catch (error) {
                console.error('Failed to report issue:', error);
                showToast('Failed to report issue. Please try again.', 'error');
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
            if (type === 'error') {
                toast.classList.add('error');
            }
            toast.classList.add('show');
            setTimeout(function() {
                toast.classList.remove('show');
                if (type === 'error') {
                    toast.classList.remove('error');
                }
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

    api.registerSocket('Worker');
});