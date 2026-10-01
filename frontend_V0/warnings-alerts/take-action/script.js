document.addEventListener('DOMContentLoaded', function() {
    const backBtn = document.getElementById('backBtn');
    const submitBtn = document.getElementById('submitBtn');
    const clearBtn = document.getElementById('clearBtn');
    const backToDetailsBtn = document.getElementById('backToDetailsBtn');
    const successMessage = document.getElementById('successMessage');
    const actionCheckboxes = document.getElementById('actionCheckboxes');
    const actionNotes = document.getElementById('actionNotes');
    const actionPrioritySelect = document.getElementById('actionPrioritySelect');
    const charCount = document.getElementById('charCount');

    const warningData = {
        'heavy-rain': {
            priority: 'HIGH PRIORITY',
            priorityClass: 'high',
            category: 'Weather Alert',
            title: 'Heavy Rain Expected',
            actions: [
                'Secure loose farm equipment and materials',
                'Clear drainage systems',
                'Delay fertilizer application',
                'Inspect crop covers and protective structures',
                'Move livestock to higher ground',
                'Stock emergency supplies'
            ]
        },
        'fertilizer-low': {
            priority: 'MEDIUM PRIORITY',
            priorityClass: 'medium',
            category: 'Inventory',
            title: 'Fertilizer Stock Low',
            actions: [
                'Contact suppliers for NPK 10-26-26 order',
                'Check alternative fertilizer availability',
                'Review application schedule',
                'Contact agricultural extension officer',
                'Assess current crop nutrient needs',
                'Compare supplier prices'
            ]
        },
        'aphid-risk': {
            priority: 'HIGH PRIORITY',
            priorityClass: 'high',
            category: 'Pest Control',
            title: 'Aphid Infestation Risk',
            actions: [
                'Begin daily field scouting',
                'Install yellow sticky traps',
                'Prepare neem oil spray',
                'Review integrated pest management plan',
                'Alert farm workers about signs to watch',
                'Contact pest control specialist'
            ]
        },
        'payment-due': {
            priority: 'MEDIUM PRIORITY',
            priorityClass: 'medium',
            category: 'Financial',
            title: 'Payment Due Soon',
            actions: [
                'Verify payroll calculations',
                'Check payroll account balance',
                'Prepare payment distribution list',
                'Confirm worker attendance records',
                'Arrange funds if needed',
                'Schedule payment day'
            ]
        }
    };

    const params = new URLSearchParams(window.location.search);
    const warningId = params.get('id') || 'heavy-rain';
    const data = warningData[warningId] || warningData['heavy-rain'];

    const priorityEl = document.getElementById('actionPriority');
    priorityEl.textContent = data.priority;
    priorityEl.className = 'priority-label ' + data.priorityClass;

    document.getElementById('actionCategory').textContent = data.category;
    document.getElementById('actionTitle').textContent = data.title;

    actionCheckboxes.innerHTML = '';
    data.actions.forEach(function(action, index) {
        const label = document.createElement('label');
        label.className = 'checkbox-label';

        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.name = 'actions';
        checkbox.value = action;
        checkbox.id = 'action-' + index;

        label.appendChild(checkbox);
        label.appendChild(document.createTextNode(action));
        actionCheckboxes.appendChild(label);
    });

    function clearErrors() {
        document.querySelectorAll('.form-section').forEach(function(section) {
            section.classList.remove('has-error');
        });
        document.querySelectorAll('.field-error').forEach(function(error) {
            error.classList.remove('show');
        });
    }

    function showError(elementId) {
        const el = document.getElementById(elementId);
        if (!el) return;
        const section = el.closest('.form-section');
        if (section) section.classList.add('has-error');
        const errorEl = section ? section.querySelector('.field-error') : null;
        if (errorEl) errorEl.classList.add('show');
    }

    function validateForm() {
        clearErrors();
        let isValid = true;

        const selectedActions = document.querySelectorAll('input[name="actions"]:checked');
        if (selectedActions.length === 0) {
            showError('actionCheckboxes');
            isValid = false;
        }

        const notes = actionNotes.value.trim();
        if (notes.length > 0 && notes.length < 10) {
            showError('actionNotes');
            isValid = false;
        }

        if (!actionPrioritySelect.value) {
            showError('actionPrioritySelect');
            isValid = false;
        }

        return isValid;
    }

    actionNotes.addEventListener('input', function() {
        const length = this.value.length;
        charCount.textContent = length;

        const counter = charCount.parentElement;
        counter.classList.remove('warning', 'limit');
        if (length >= 450) {
            counter.classList.add('limit');
        } else if (length >= 350) {
            counter.classList.add('warning');
        }

        if (length >= 10) {
            document.getElementById('actionNotes').closest('.form-section').classList.remove('has-error');
        }
    });

    document.querySelectorAll('input[name="actions"]').forEach(function(cb) {
        cb.addEventListener('change', function() {
            const anyChecked = document.querySelectorAll('input[name="actions"]:checked').length > 0;
            if (anyChecked) {
                document.getElementById('actionCheckboxes').closest('.form-section').classList.remove('has-error');
            }
        });
    });

    actionPrioritySelect.addEventListener('change', function() {
        if (this.value) {
            this.closest('.form-section').classList.remove('has-error');
        }
    });

    if (backBtn) {
        backBtn.addEventListener('click', function() {
            window.location.href = '../index.html';
        });
    }

    if (submitBtn) {
        submitBtn.addEventListener('click', function() {
            if (!validateForm()) {
                const firstError = document.querySelector('.form-section.has-error');
                if (firstError) {
                    firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
                }
                return;
            }

            const selectedActions = [];
            document.querySelectorAll('input[name="actions"]:checked').forEach(function(cb) {
                selectedActions.push(cb.value);
            });

            const status = document.querySelector('input[name="status"]:checked').value;
            const notes = actionNotes.value.trim();
            const priority = actionPrioritySelect.value;

            console.log('Action submitted:', {
                warningId: warningId,
                selectedActions: selectedActions,
                status: status,
                notes: notes,
                priority: priority
            });

            successMessage.classList.add('show');
            clearErrors();

            setTimeout(function() {
                successMessage.classList.remove('show');
            }, 3000);
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', function() {
            document.querySelectorAll('input[name="actions"]').forEach(function(cb) {
                cb.checked = false;
            });
            document.querySelector('input[name="status"][value="in-progress"]').checked = true;
            actionNotes.value = '';
            actionPrioritySelect.value = '';
            charCount.textContent = '0';
            charCount.parentElement.classList.remove('warning', 'limit');
            successMessage.classList.remove('show');
            clearErrors();
        });
    }

    if (backToDetailsBtn) {
        backToDetailsBtn.addEventListener('click', function() {
            window.location.href = '../view-details/index.html?id=' + warningId;
        });
    }
});
