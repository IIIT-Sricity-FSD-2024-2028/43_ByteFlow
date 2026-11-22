/**
 * Register — React port of frontend_V0/register/index.html (Create Account).
 * Body rendered against the original Unsplash background. Validation and
 * submit/redirect behaviour mirror the legacy script.js; the account is
 * created through the real backend (POST /auth/register), like V0's page did.
 */
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { request as apiRequest } from '../../services/apiClient';
import { validateEmail, validatePhone, validatePassword, validateNonEmpty } from '../../utils/validators';
import { showToast } from '../../components/feedback/Toast';
import BackToLogin from '../../components/BackToLogin/BackToLogin';
import FarmGpsButton from '../../features/farmWeather/FarmGpsButton';
import { AREA_UNITS, INDIAN_STATES, IRRIGATION_TYPES, SOIL_TYPES } from '../../features/farmWeather/constants';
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

const EMPTY_FARM = {
  villageTown: '', district: '', state: '', pinCode: '',
  farmArea: '', farmAreaUnit: 'Acres', soilType: '', irrigationSource: '',
};

function validateFarm(farm) {
  const errors = [];
  if (!farm.villageTown.trim()) errors.push('Village / town is required');
  if (!farm.district.trim()) errors.push('District is required');
  if (!farm.state) errors.push('Please select your state');
  if (!/^[1-9][0-9]{5}$/.test(farm.pinCode.trim())) errors.push('PIN code must be 6 digits');
  if (!(Number(farm.farmArea) >= 0.01 && Number(farm.farmArea) <= 100000)) errors.push('Enter a valid land area');
  return errors;
}

export default function Register({ onNavigate }) {
  const [searchParams] = useSearchParams();
  const queryRole = (searchParams.get('role') || '').toLowerCase();
  const initialRole = queryRole === 'farmer' || queryRole === 'supervisor' || queryRole === 'worker' ? queryRole : '';

  const [userType, setUserType] = useState(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [focused, setFocused] = useState(null);

  const [farm, setFarm] = useState(EMPTY_FARM);
  const [coordinates, setCoordinates] = useState(null);
  const isFarmer = userType === 'farmer';
  const setFarmField = (key) => (e) => setFarm((prev) => ({ ...prev, [key]: e.target.value }));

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
    if (isFarmer) errors.push(...validateFarm(farm));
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

    // Keep the onboarding hand-off free of credentials.
    const { password: _omitPassword, ...registrationHandoff } = payload;
    sessionStorage.setItem('registrationUser', JSON.stringify(registrationHandoff));

    if (isFarmer) {
      payload.farm = {
        villageTown: farm.villageTown.trim(),
        district: farm.district.trim(),
        state: farm.state,
        pinCode: farm.pinCode.trim(),
        farmArea: Number(farm.farmArea),
        farmAreaUnit: farm.farmAreaUnit,
        soilType: farm.soilType || undefined,
        irrigationSource: farm.irrigationSource || undefined,
        coordinates: coordinates || undefined,
      };
    }

    setBusy(true);
    try {
      const result = await apiRequest('/auth/register', { method: 'POST', body: payload });
      console.log('Registration successful:', result);

      const user = result.user || result;
      const token = result.accessToken || (result.data && result.data.accessToken);

      if (user && user.id) {
        localStorage.setItem('userId', String(user.id));
        localStorage.setItem('userRole', user.role || role);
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
        if (role === 'Supervisor') {
          window.location.assign('/supervisor/verification');
        } else if (role === 'Farmer') {
          window.location.assign('/farmer/complete-profile');
        } else {
          window.location.assign('/worker/dashboard');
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
      <BackToLogin to={userType ? `/login/${userType}` : '/select-role'} />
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

              {isFarmer && (
                <fieldset className={styles['farm-fields']}>
                  <legend>Your farm</legend>
                  <p className={styles['farm-note']}>
                    Shared, with your phone number, with the supervisor you request, so they can warn you about dangerous weather.
                  </p>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-villageTown" className={styles['form-label']}>Village / Town</label>
                    <input id="farm-villageTown" className={styles['form-input']} value={farm.villageTown} onChange={setFarmField('villageTown')} maxLength={100} placeholder="e.g. Sricity" />
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-district" className={styles['form-label']}>District</label>
                    <input id="farm-district" className={styles['form-input']} value={farm.district} onChange={setFarmField('district')} maxLength={100} placeholder="e.g. Tirupati" />
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-state" className={styles['form-label']}>State</label>
                    <select id="farm-state" className={styles['form-select']} value={farm.state} onChange={setFarmField('state')}>
                      <option value="">Select state</option>
                      {INDIAN_STATES.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-pinCode" className={styles['form-label']}>PIN Code</label>
                    <input id="farm-pinCode" className={styles['form-input']} value={farm.pinCode} onChange={setFarmField('pinCode')} inputMode="numeric" maxLength={6} placeholder="6-digit PIN code" />
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-farmArea" className={styles['form-label']}>Land Area</label>
                    <input id="farm-farmArea" className={styles['form-input']} value={farm.farmArea} onChange={setFarmField('farmArea')} type="number" min="0.01" step="any" placeholder="e.g. 5" />
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-farmAreaUnit" className={styles['form-label']}>Area Unit</label>
                    <select id="farm-farmAreaUnit" className={styles['form-select']} value={farm.farmAreaUnit} onChange={setFarmField('farmAreaUnit')}>
                      {AREA_UNITS.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-soilType" className={styles['form-label']}>Soil Type (optional)</label>
                    <select id="farm-soilType" className={styles['form-select']} value={farm.soilType} onChange={setFarmField('soilType')}>
                      <option value="">Not sure</option>
                      {SOIL_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </div>
                  <div className={styles['form-group']}>
                    <label htmlFor="farm-irrigationSource" className={styles['form-label']}>Irrigation (optional)</label>
                    <select id="farm-irrigationSource" className={styles['form-select']} value={farm.irrigationSource} onChange={setFarmField('irrigationSource')}>
                      <option value="">Not sure</option>
                      {IRRIGATION_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                    </select>
                  </div>
                  <FarmGpsButton value={coordinates} onChange={setCoordinates} />
                </fieldset>
              )}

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