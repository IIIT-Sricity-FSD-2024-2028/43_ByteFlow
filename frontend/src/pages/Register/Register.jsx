/**
 * Register — React port of frontend_V0/register/index.html (Create Account).
 * Body rendered against the original Unsplash background. Validation and
 * submit/redirect behaviour mirror the legacy script.js; the account is
 * created through the real backend (POST /auth/register), like V0's page did.
 */
import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { registerAccount } from '../../features/auth/slices/accountSlice';
import { validateEmail, validatePhone, validatePassword, validateNonEmpty } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import BackToLogin from '../../components/BackToLogin/BackToLogin';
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
  const [searchParams] = useSearchParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const queryRole = (searchParams.get('role') || '').toLowerCase();
  const initialRole = queryRole === 'farmer' || queryRole === 'supervisor' || queryRole === 'worker' ? queryRole : '';

  const [userType, setUserType] = useState(initialRole);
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

    const role = ROLE_MAP[userType] || 'Farmer';
    const nameParts = userData.name.split(/\s+/).filter(Boolean);
    const firstName = nameParts[0] || userData.name;
    const lastName = nameParts.slice(1).join(' ');
    const computedFullName = lastName ? `${firstName} ${lastName}`.trim() : firstName;
    const cleanPhone = phone.replace(/[\s\-+]/g, '');

    const payload = {
      firstName,
      lastName,
      name: computedFullName,
      email: userData.email,
      phone: cleanPhone,
      phoneNumber: cleanPhone,
      password: userData.password,
      role,
    };

    setBusy(true);
    const result = await dispatch(registerAccount(payload));
    if (result.error) {
      toast(result.payload, 'error');
      setBusy(false);
      return;
    }

    toast('Registration successful!', 'success');
    if (role === 'Supervisor') navigate('/supervisor/verification');
    // A farmer confirms the farm location first: supervisor discovery is
    // matched geographically against those coordinates, so it cannot come
    // before them.
    else if (role === 'Farmer') navigate('/farmer/complete-profile');
    else navigate('/worker/dashboard');
  }

  return (
    <div className={styles.page}>
      <BackToLogin />
      <div className={styles['register-container']}>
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
                      <option key={opt.value} value={opt.value} disabled={opt.value === ''}>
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

              <button type="submit" id="registerSubmitBtn" className={styles['register-button']} disabled={busy}>
                {busy ? 'Creating account...' : 'Register'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}