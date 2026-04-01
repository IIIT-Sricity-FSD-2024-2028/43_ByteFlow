/**
 * Shared Toast Notification Utility
 * Provides a beautiful, animated toast notification system
 */

(function() {
  let toastContainer = null;
  let activeToasts = [];

  function createToastContainer() {
    if (!toastContainer) {
      toastContainer = document.createElement('div');
      toastContainer.id = 'toastContainer';
      toastContainer.style.cssText = `
        position: fixed;
        top: 24px;
        right: 24px;
        z-index: 10000;
        display: flex;
        flex-direction: column;
        gap: 12px;
        max-height: calc(100vh - 48px);
        overflow-y: auto;
      `;
      document.body.appendChild(toastContainer);
    }
  }

  function showToast(message, type = 'success', duration = 4000) {
    createToastContainer();

    const toast = document.createElement('div');
    toast.className = `toast-notification ${type}`;
    toast.style.position = 'relative';

    let iconSvg = '';
    if (type === 'success') {
      iconSvg = '<svg viewBox="0 0 24 24"><path d="M20 6L9 17l-5-5"/></svg>';
    } else if (type === 'error') {
      iconSvg = '<svg viewBox="0 0 24 24"><path d="M18 6L6 18M6 6l12 12"/></svg>';
    } else if (type === 'warning') {
      iconSvg = '<svg viewBox="0 0 24 24"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>';
    }

    let title = '';
    if (type === 'success') title = 'Success';
    else if (type === 'error') title = 'Error';
    else if (type === 'warning') title = 'Warning';

    toast.innerHTML = `
      <div class="toast-icon ${type}">${iconSvg}</div>
      <div class="toast-content">
        <div class="toast-title">${title}</div>
        <div class="toast-message">${message}</div>
      </div>
      <button class="toast-close">&times;</button>
      <div class="toast-progress ${type}"></div>
    `;

    toastContainer.appendChild(toast);

    requestAnimationFrame(() => {
      toast.classList.add('show');
    });

    const closeToast = () => {
      toast.classList.remove('show');
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 400);
    };

    toast.querySelector('.toast-close').addEventListener('click', closeToast);

    const timer = setTimeout(closeToast, duration);

    activeToasts.push({ toast, timer });

    return closeToast;
  }

  window.showToast = showToast;

  if (typeof window.showToast === 'function') {
    window.alert = function(message) {
      showToast(message, 'warning', 5000);
    };
  }
})();
