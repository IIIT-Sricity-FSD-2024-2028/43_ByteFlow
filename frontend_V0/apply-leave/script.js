/**
 * Apply for Leave - Worker Portal
 * Submits leave request and notifies farmer via socket
 */

let selectedLeaveType = 'sick';
let selectedDuration = 'full';

document.addEventListener('DOMContentLoaded', function() {
    const leaveTypeBtns = document.querySelectorAll('.leave-type-btn');
    const durationBtns = document.querySelectorAll('.duration-btn');
    const cancelBtn = document.querySelector('.btn-cancel');
    const submitBtn = document.querySelector('.btn-submit');
    const startDateInput = document.querySelectorAll('.form-input')[0];
    const endDateInput = document.querySelectorAll('.form-input')[1];
    const reasonTextarea = document.querySelector('.form-textarea');

    // Leave type selection
    leaveTypeBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            leaveTypeBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            selectedLeaveType = this.textContent.trim().toLowerCase().includes('sick') ? 'sick' :
                                 this.textContent.trim().toLowerCase().includes('personal') ? 'personal' : 'vacation';
        });
    });

    // Duration selection
    durationBtns.forEach(btn => {
        btn.addEventListener('click', function() {
            durationBtns.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            selectedDuration = this.textContent.trim().toLowerCase().includes('half') ? 'half' : 'full';
        });
    });

    // Cancel button
    if (cancelBtn) {
        cancelBtn.addEventListener('click', function() {
            window.location.href = '../worker-dashboard/index.html';
        });
    }

    // Submit button
    if (submitBtn) {
        submitBtn.addEventListener('click', async function() {
            const startDate = startDateInput?.value;
            const endDate = endDateInput?.value;
            const reason = reasonTextarea?.value.trim();

            // Validate
            if (!startDate) {
                await dialog.warning('Please select a start date', { title: 'Required' });
                return;
            }
            if (!endDate) {
                await dialog.warning('Please select an end date', { title: 'Required' });
                return;
            }
            if (!reason) {
                await dialog.warning('Please provide a reason for leave', { title: 'Required' });
                return;
            }

            const workerId = parseInt(localStorage.getItem('userId'));
            if (!workerId) {
                await dialog.error('User not logged in', { title: 'Error' });
                return;
            }

            const leaveData = {
                userId: workerId,
                leaveType: selectedLeaveType,
                duration: selectedDuration,
                startDate: startDate,
                endDate: endDate,
                reason: reason,
                status: 'pending'
            };

            submitBtn.disabled = true;
            submitBtn.textContent = 'Submitting...';

            try {
                const result = await api.applyLeave(leaveData);
                
                // Emit socket event to notify farmer
                try {
                    await api.ensureSocketConnected();
                    api.emit('leaves:change', {
                        action: 'create',
                        data: result,
                        userId: workerId
                    });
                } catch (e) {
                    console.log('Socket notification failed, attendance page will sync via polling');
                }

                await dialog.success('Leave application submitted successfully!', { title: 'Success' });
                window.location.href = '../worker-dashboard/index.html';
                
            } catch (error) {
                console.error('Failed to apply leave:', error);
                await dialog.error('Failed to submit leave application. Please try again.', { title: 'Error' });
                submitBtn.disabled = false;
                submitBtn.textContent = 'Submit Leave Request';
            }
        });
    }
});
