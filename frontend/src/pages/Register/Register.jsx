/**
 * Register — React port of frontend_V0/register/index.html (Create Account).
 * Body rendered against the original Unsplash background. Validation and
 * submit/redirect behaviour mirror the legacy script.js; the account is
 * created through the real backend (POST /auth/register), like V0's page did.
 */
import { useState } from 'react';
import { request as apiRequest } from '../../services/apiClient';
import { validateEmail, validatePhone, validatePassword, validateNonEmpty } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import styles from './Register.module.css';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

const ROLE_OPTIONS = [
  { value: '', label: 'Select role' },
  { value: 'farmer', label: 'Farmer' },
  { value: 'supervisor', label: 'Supervisor' },
  { value: 'worker', label: 'Worker' },
];

const ROLE_MAP = {
  farmer: 'Farmer',
  supervisor: 'Supervisor',
  worker: 'Worker',
};

export default function Register({ onNavigate }) {
  const [userType, setUserType] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(null);

  const go = (target) => onNavigate && onNavigate(target);

  function validate(data) {
    const errors = [];
    if (!data.userType) errors.push('Please select a role');
    const nameErr = validateNonEmpty(data.name, 'Name');
    if (nameErr) errors.push(nameErr);
    const emailErr = validateEmail(data.email);
    if (emailErr) errors.push(emailErr);
    const phoneErr = validatePhone(data.phone);
    if (phoneErr) errors.push(phoneErr);
    const pwErr = validatePassword(data.password);
    if (pwErr) errors.push(pwErr);
    return errors;
  }

  async function handleSubmit(e) {
    e.preventDefault();

    const userData = {
      userType,
      name: name.trim(),
      email: email.trim(),
      phone: phone.trim(),
      password: password.trim(),
    };

    const errors = validate(userData);
    if (errors.length > 0) {
      toast(errors.join('<br>'), 'error');
      return;
    }

    const role = ROLE_MAP[userType] || 'Worker';
    const nameParts = userData.name.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || userData.name;
    const lastName = nameParts.slice(1).join(' ');
    const computedFullName = lastName ? `${firstName} ${lastName}`.trim() : firstName;

    const payload = {
      firstName,
      lastName,
      name: computedFullName,
      email: userData.email,
      phone: phone.replace(/\s/g, ''),
      password: userData.password,
      role,
    };

    sessionStorage.setItem('registrationUser', JSON.stringify(payload));

    setBusy(true);
    try {
      const result = await apiRequest('/auth/register', { method: 'POST', body: payload });
      console.log('Registration successful:', result);

      const user = result.user || result;
      const token = result.accessToken || (result.data && result.data.accessToken);

      if (user && user.id) {
        localStorage.setItem('userId', String(user.id));
        localStorage.setItem('userRole', user.role || (role === 'Farmer' ? 'Farmer' : 'Worker'));
        localStorage.setItem('userEmail', user.email || '');
        localStorage.setItem('userName', user.name || computedFullName);
        localStorage.setItem('userStatus', user.status || 'active');
        if (role === 'Farmer') {
          localStorage.setItem('farmerProfileCompleted', 'false');
        }
      }
      if (token) {
        localStorage.setItem('accessToken', token);
      }

      toast('Registration successful! Redirecting...', 'success');
      setTimeout(() => {
        // Full-page navigation: the role guards read the auth context captured
        // at app mount, so an in-app navigate() right after registering would
        // bounce through RoleRoute back to /login (same pattern as the login pages).
        if (role === 'Supervisor') {
          window.location.assign('/supervisor/verification');
        } else if (role === 'Farmer') {
          // shortcut: V0 goes to complete-farmer-profile (no React port yet), use the profile page that completes it; split into a dedicated page when one exists.
          window.location.assign('/farmer/settings');
        } else if (role === 'Worker') {
          window.location.assign('/login/worker');
        } else {
          window.location.assign('/select-role');
        }
      }, 1000);
    } catch (error) {
      console.error('Registration failed:', error);
      toast(error.message || 'Registration failed. Please try again.', 'error');
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <div className={styles['register-container']}>
        <button className={styles['back-link']} onClick={() => go('role-select')}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M19 12H5M12 19l-7-7 7-7" />
          </svg>
          Back to Login
        </button>

        <div className={styles['register-card']}>
          <div className={styles['card-header']}>
            <div className={styles.logo}>
              <svg width="56" height="56" viewBox="0 0 56 56" fill="none">
                <rect width="56" height="56" rx="12" fill="#DCFCE7" />
                <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#008236" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>
            <h1 className={styles['card-title']}>Create Account</h1>
          </div>

          <div className={styles['card-content']}>
            <form className={styles['register-form']} onSubmit={handleSubmit}>
              <div className={`${styles['form-group']}${focused === 'userType' ? ' focused' : ''}`}>
                <label htmlFor="userType" className={styles['form-label']}>Register as</label>
                <div className={styles['select-wrapper']}>
                  <select
                    id="userType"
                    className={styles['form-select']}
                    value={userType}
                    onChange={(e) => setUserType(e.target.value)}
                    onFocus={() => setFocused('userType')}
                    onBlur={() => setFocused(null)}
                  >
                    {ROLE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value} disabled={opt.value === '' ? !userType : false}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <svg className={styles['select-icon']} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </div>
              </div>

              <div className={`${styles['form-group']}${focused === 'name' ? ' focused' : ''}`}>
                <label htmlFor="name" className={styles['form-label']}>Name</label>
                <input
                  type="text"
                  id="name"
                  className={styles['form-input']}
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onFocus={() => setFocused('name')}
                  onBlur={() => setFocused(null)}
                />
              </div>

              <div className={`${styles['form-group']}${focused === 'email' ? ' focused' : ''}`}>
                <label htmlFor="email" className={styles['form-label']}>Email</label>
                <input
                  type="email"
                  id="email"
                  className={styles['form-input']}
                  placeholder="Enter your email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocused('email')}
                  onBlur={() => setFocused(null)}
                />
              </div>

              <div className={`${styles['form-group']}${focused === 'phone' ? ' focused' : ''}`}>
                <label htmlFor="phone" className={styles['form-label']}>Phone Number</label>
                <input
                  type="tel"
                  id="phone"
                  className={styles['form-input']}
                  placeholder="Enter your phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  onFocus={() => setFocused('phone')}
                  onBlur={() => setFocused(null)}
                />
              </div>

              <div className={`${styles['form-group']}${focused === 'password' ? ' focused' : ''}`}>
                <label htmlFor="password" className={styles['form-label']}>Password</label>
                <input
                  type="password"
                  id="password"
                  className={styles['form-input']}
                  placeholder="Create a password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                />
              </div>

              <button type="submit" className={styles['register-button']} disabled={busy}>
                {busy ? 'Creating account...' : 'Next'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}