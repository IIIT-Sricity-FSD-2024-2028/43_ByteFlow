/**
 * FarmOps Utility Functions
 * Handles localStorage, empty states, duplicate prevention, and loading states
 */

const FarmUtils = {
    // Safe localStorage operations with error handling
    storage: {
        get: function(key, defaultValue = []) {
            try {
                const data = localStorage.getItem(key);
                return data ? JSON.parse(data) : defaultValue;
            } catch (e) {
                console.warn(`FarmUtils: Failed to get ${key} from localStorage:`, e);
                return defaultValue;
            }
        },
        set: function(key, value) {
            try {
                localStorage.setItem(key, JSON.stringify(value));
                return true;
            } catch (e) {
                console.warn(`FarmUtils: Failed to save ${key} to localStorage:`, e);
                return false;
            }
        },
        remove: function(key) {
            try {
                localStorage.removeItem(key);
                return true;
            } catch (e) {
                console.warn(`FarmUtils: Failed to remove ${key} from localStorage:`, e);
                return false;
            }
        }
    },

    // Check for duplicate entries
    isDuplicate: function(storageKey, fieldName, value) {
        const items = this.storage.get(storageKey);
        return items.some(item => {
            if (typeof item === 'object' && item[fieldName]) {
                return item[fieldName].toLowerCase() === value.toLowerCase();
            }
            return false;
        });
    },

    // Add item with duplicate check
    addItem: function(storageKey, newItem, idField = 'id', nameField = 'name') {
        const items = this.storage.get(storageKey);
        
        if (this.isDuplicate(storageKey, nameField, newItem[nameField])) {
            return { success: false, error: `A ${nameField === 'title' ? 'task' : 'item'} with this name already exists` };
        }
        
        newItem[idField] = newItem[idField] || idField.toUpperCase() + Date.now();
        newItem.dateCreated = newItem.dateCreated || new Date().toISOString();
        
        items.push(newItem);
        this.storage.set(storageKey, items);
        
        return { success: true, item: newItem };
    },

    // Update item
    updateItem: function(storageKey, id, updates) {
        const items = this.storage.get(storageKey);
        const index = items.findIndex(item => item.id === id);
        
        if (index === -1) {
            return { success: false, error: 'Item not found' };
        }
        
        items[index] = { ...items[index], ...updates, lastUpdated: new Date().toISOString() };
        this.storage.set(storageKey, items);
        
        return { success: true, item: items[index] };
    },

    // Delete item
    deleteItem: function(storageKey, id) {
        const items = this.storage.get(storageKey);
        const filtered = items.filter(item => item.id !== id);
        
        if (filtered.length === items.length) {
            return { success: false, error: 'Item not found' };
        }
        
        this.storage.set(storageKey, filtered);
        return { success: true };
    },

    // Create empty state HTML
    createEmptyState: function(message = 'No data found', icon = '📋') {
        return `
            <div class="empty-state" style="text-align: center; padding: 40px 20px; color: #6B7280;">
                <div style="font-size: 48px; margin-bottom: 16px;">${icon}</div>
                <h3 style="font-size: 18px; font-weight: 600; margin-bottom: 8px; color: #374151;">${message}</h3>
                <p style="font-size: 14px;">Add new items or check back later.</p>
            </div>
        `;
    },

    // Check if list is empty and render empty state
    renderEmptyIfNeeded: function(containerSelector, items, message, icon) {
        const container = document.querySelector(containerSelector);
        if (!container) return false;
        
        if (!items || items.length === 0) {
            container.innerHTML = this.createEmptyState(message, icon);
            return true;
        }
        return false;
    },

    // Set button loading state
    setButtonLoading: function(button, loading = true) {
        if (!button) return;
        
        if (loading) {
            button.disabled = true;
            button.dataset.originalText = button.textContent;
            button.textContent = 'Processing...';
            button.classList.add('loading');
        } else {
            button.disabled = false;
            button.textContent = button.dataset.originalText || button.textContent;
            button.classList.remove('loading');
        }
    },

    // Validate required fields
    validateRequired: function(fields) {
        const errors = [];
        
        fields.forEach(field => {
            if (!field.value || !field.value.trim()) {
                errors.push(`${field.name} is required`);
            }
        });
        
        return errors;
    },

    // Validate numeric fields
    validateNumeric: function(value, fieldName, min = null, max = null) {
        if (!value) return null;
        
        const num = Number(value);
        if (isNaN(num)) {
            return `${fieldName} must be a number`;
        }
        
        if (min !== null && num < min) {
            return `${fieldName} must be at least ${min}`;
        }
        
        if (max !== null && num > max) {
            return `${fieldName} must be at most ${max}`;
        }
        
        return null;
    },

    // Validate date range
    validateDateRange: function(startDate, endDate) {
        if (!startDate || !endDate) return null;
        
        const start = new Date(startDate);
        const end = new Date(endDate);
        
        if (end < start) {
            return 'End date cannot be before start date';
        }
        
        return null;
    }
};

window.FarmUtils = FarmUtils;