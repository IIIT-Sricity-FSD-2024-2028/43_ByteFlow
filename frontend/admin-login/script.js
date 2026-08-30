document.addEventListener('DOMContentLoaded', function() {
  const form = document.getElementById('loginForm');
  const roleSelect = document.getElementById('role');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');

  form?.addEventListener('submit', async function(e) {
    e.preventDefault();
    const role = roleSelect.value;
    const email = emailInput.value.trim();
    const password = passwordInput.value.trim();
    if (!email || !password) { showToast('Enter credentials', 'error'); return; }
    try {
      const result = await api.login(email, password);
      const user = result.user || result;
      if (user.role !== role) {
        showToast(`Access denied. You are ${user.role}`, 'error');
        return;
      }
      // store and redirect to shared admin dashboard
      api.setSessionUser(user);
      localStorage.setItem('userRole', user.role);
      window.location.href = '../admin-dashboard/index.html';
    } catch (err) {
      showToast(err.message || 'Login failed', 'error');
    }
  });
});