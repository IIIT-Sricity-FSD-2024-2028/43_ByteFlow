const API_BASE = '/api';

const ROLE_LOGIN_MAP = {
  'TechnicalAdmin': '../technical-admin-login/index.html',
  'SupervisorVerificationAdmin': '../verification-admin-login/index.html',
  'OperationsAdmin': '../operations-admin-login/index.html',
  'Superuser': '../super-admin-login/index.html',
};

function selectRole(role) {
  sessionStorage.setItem('selectedAdminRole', role);
  
  const loginUrl = ROLE_LOGIN_MAP[role];
  if (loginUrl) {
    window.location.href = loginUrl;
  } else {
    showError('Login page for this role is not yet available.');
  }
}

function showError(message) {
  const errorDiv = document.createElement('div');
  errorDiv.className = 'error-toast';
  errorDiv.textContent = message;
  errorDiv.style.cssText = `
    position: fixed;
    bottom: 20px;
    left: 50%;
    transform: translateX(-50%);
    background: #EF4444;
    color: white;
    padding: 12px 24px;
    border-radius: 8px;
    font-size: 14px;
    z-index: 1000;
    animation: fadeIn 0.3s ease;
  `;
  document.body.appendChild(errorDiv);
  
  setTimeout(() => {
    errorDiv.style.animation = 'fadeOut 0.3s ease';
    setTimeout(() => errorDiv.remove(), 300);
  }, 3000);
}

const style = document.createElement('style');
style.textContent = `
  @keyframes fadeIn {
    from { opacity: 0; transform: translateX(-50%) translateY(10px); }
    to { opacity: 1; transform: translateX(-50%) translateY(0); }
  }
  @keyframes fadeOut {
    from { opacity: 1; transform: translateX(-50%) translateY(0); }
    to { opacity: 0; transform: translateX(-50%) translateY(10px); }
  }
`;
document.head.appendChild(style);

document.addEventListener('DOMContentLoaded', () => {
  sessionStorage.removeItem('selectedAdminRole');
});
