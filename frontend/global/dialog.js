/**
 * Shared Dialog/Modal Notification Utility
 * Provides beautiful, animated dialog/modal system
 * Replaces browser-native alert(), confirm(), prompt()
 */

(function() {
  let dialogContainer = null;
  let confirmCallback = null;
  let promptCallback = null;

  function createDialogContainer() {
    if (!dialogContainer) {
      dialogContainer = document.createElement('div');
      dialogContainer.id = 'dialogContainer';
      dialogContainer.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        z-index: 9999;
        display: none;
        justify-content: center;
        align-items: center;
      `;
      document.body.appendChild(dialogContainer);
    }
  }

  function escapeHtml(str) {
    if (!str) return '';
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }

  function showDialog(options) {
    createDialogContainer();
    
    const {
      type = 'info',
      title = '',
      message = '',
      confirmText = 'OK',
      cancelText = 'Cancel',
      showCancel = false,
      destructive = false,
      inputPlaceholder = '',
      inputValue = '',
      onConfirm = null,
      onCancel = null,
      width = 'auto'
    } = options;

    const icons = {
      success: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`,
      error: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>`,
      warning: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
      info: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>`,
      question: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 015.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`
    };

    const colors = {
      success: { bg: '#DCFCE7', color: '#15803D', iconBg: '#DCFCE7' },
      error: { bg: '#FEE2E2', color: '#DC2626', iconBg: '#FEE2E2' },
      warning: { bg: '#FEF3C7', color: '#D97706', iconBg: '#FEF3C7' },
      info: { bg: '#DBEAFE', color: '#1D4ED8', iconBg: '#DBEAFE' },
      question: { bg: '#E0E7FF', color: '#4F46E5', iconBg: '#E0E7FF' }
    };

    const color = colors[type] || colors.info;
    const icon = icons[type] || icons.info;

    let inputHtml = '';
    if (options.showInput) {
      inputHtml = `
        <div class="dialog-input-wrapper">
          <input type="text" class="dialog-input" id="dialogInput" placeholder="${escapeHtml(inputPlaceholder)}" value="${escapeHtml(inputValue)}" />
        </div>
      `;
    }

    const cancelBtn = showCancel ? `
      <button class="dialog-btn dialog-btn-secondary" id="dialogCancelBtn">${escapeHtml(cancelText)}</button>
    ` : '';

    const confirmBtnClass = destructive ? 'dialog-btn dialog-btn-danger' : 'dialog-btn dialog-btn-primary';
    const confirmBtnStyle = destructive ? 'background: var(--danger-color); border-color: var(--danger-color);' : '';

    dialogContainer.innerHTML = `
      <div class="dialog-backdrop" id="dialogBackdrop"></div>
      <div class="dialog-modal" style="${width !== 'auto' ? 'max-width: ' + width : ''}">
        <div class="dialog-icon-wrapper" style="background: ${color.iconBg};">
          <div class="dialog-icon" style="color: ${color.color};">
            ${icon}
          </div>
        </div>
        ${title ? `<h3 class="dialog-title">${escapeHtml(title)}</h3>` : ''}
        <p class="dialog-message">${escapeHtml(message)}</p>
        ${inputHtml}
        <div class="dialog-actions">
          ${cancelBtn}
          <button class="${confirmBtnClass}" id="dialogConfirmBtn" style="${confirmBtnStyle}">${escapeHtml(confirmText)}</button>
        </div>
      </div>
    `;

    dialogContainer.style.display = 'flex';
    dialogContainer.querySelector('.dialog-modal').classList.add('dialog-modal-active');

    const backdrop = document.getElementById('dialogBackdrop');
    const confirmBtn = document.getElementById('dialogConfirmBtn');
    const cancelBtnEl = document.getElementById('dialogCancelBtn');

    backdrop.addEventListener('click', () => hideDialog(onCancel));
    confirmBtn.addEventListener('click', () => {
      if (options.showInput) {
        const input = document.getElementById('dialogInput');
        hideDialog(() => onConfirm && onConfirm(input.value));
      } else {
        hideDialog(() => onConfirm && onConfirm());
      }
    });
    if (cancelBtnEl) {
      cancelBtnEl.addEventListener('click', () => hideDialog(onCancel));
    }

    if (options.showInput) {
      setTimeout(() => {
        const input = document.getElementById('dialogInput');
        if (input) input.focus();
      }, 100);
    } else {
      setTimeout(() => confirmBtn.focus(), 100);
    }

    function handleKeydown(e) {
      if (e.key === 'Escape') {
        hideDialog(onCancel);
        document.removeEventListener('keydown', handleKeydown);
      }
      if (e.key === 'Enter' && !options.showInput) {
        hideDialog(() => onConfirm && onConfirm());
        document.removeEventListener('keydown', handleKeydown);
      }
      if (e.key === 'Enter' && options.showInput) {
        const input = document.getElementById('dialogInput');
        hideDialog(() => onConfirm && onConfirm(input.value));
        document.removeEventListener('keydown', handleKeydown);
      }
    }
    document.addEventListener('keydown', handleKeydown);

    return confirmBtn;
  }

  function hideDialog(callback) {
    const modal = dialogContainer.querySelector('.dialog-modal');
    if (modal) {
      modal.classList.remove('dialog-modal-active');
      modal.classList.add('dialog-modal-hide');
    }
    dialogContainer.style.display = 'none';
    setTimeout(() => {
      dialogContainer.innerHTML = '';
      if (callback) callback();
    }, 200);
  }

  window.dialog = {
    show: showDialog,
    hide: hideDialog,
    
    alert: function(message, options = {}) {
      return new Promise((resolve) => {
        showDialog({
          type: options.type || 'info',
          title: options.title || '',
          message: message,
          confirmText: options.confirmText || 'OK',
          showCancel: false,
          onConfirm: resolve,
          width: options.width || '400px'
        });
      });
    },

    confirm: function(message, options = {}) {
      return new Promise((resolve) => {
        showDialog({
          type: options.type || 'question',
          title: options.title || 'Confirm',
          message: message,
          confirmText: options.confirmText || 'Confirm',
          cancelText: options.cancelText || 'Cancel',
          showCancel: true,
          destructive: options.destructive || false,
          onConfirm: () => resolve(true),
          onCancel: () => resolve(false),
          width: options.width || '400px'
        });
      });
    },

    prompt: function(message, defaultValue, options = {}) {
      return new Promise((resolve) => {
        showDialog({
          type: options.type || 'question',
          title: options.title || 'Enter Value',
          message: message,
          confirmText: options.confirmText || 'Submit',
          cancelText: options.cancelText || 'Cancel',
          showCancel: true,
          showInput: true,
          inputPlaceholder: options.placeholder || '',
          inputValue: defaultValue || '',
          onConfirm: (value) => resolve(value),
          onCancel: () => resolve(null),
          width: options.width || '400px'
        });
      });
    },

    success: function(message, options = {}) {
      return this.alert(message, { ...options, type: 'success' });
    },

    error: function(message, options = {}) {
      return this.alert(message, { ...options, type: 'error' });
    },

    warning: function(message, options = {}) {
      return this.alert(message, { ...options, type: 'warning' });
    },

    info: function(message, options = {}) {
      return this.alert(message, { ...options, type: 'info' });
    },

    confirmDestructive: function(message, options = {}) {
      return this.confirm(message, { ...options, destructive: true, type: 'error' });
    }
  };

  window.dialogAlert = window.dialog.alert.bind(window.dialog);
  window.dialogConfirm = window.dialog.confirm.bind(window.dialog);
  window.dialogPrompt = window.dialog.prompt.bind(window.dialog);

})();
