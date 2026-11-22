import React, { useState, useEffect } from 'react';
import * as api from '../../../services/endpoints';
import { showToast } from '../../../components/feedback/Toast';
import FarmGpsButton from '../../../features/farmWeather/FarmGpsButton';
import { saveFarmCoordinates } from '../../../features/farmWeather/api';
import { IRRIGATION_TYPES, SOIL_TYPES } from '../../../features/farmWeather/constants';
import './CompleteFarmerProfile.css';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

function cleanName(raw) {
  if (!raw) return '';
  const trimmed = String(raw).trim();
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length === 2 && parts[0].toLowerCase() === parts[1].toLowerCase()) {
    return parts[0];
  }
  return trimmed;
}

export default function CompleteFarmerProfile({ onNavigate }) {
  const [userId, setUserId] = useState(null);
  const [profileCompleted, setProfileCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);
  const [coordinates, setCoordinates] = useState(null);

  // Form State
  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    farmName: '',
    villageTown: '',
    district: '',
    state: '',
    pinCode: '',
    farmArea: '',
    farmAreaUnit: 'Acres',
    ownership: 'Owned',
    farmingMethod: 'Conventional',
    farmingExperience: 5,
    workersRequired: 2,
    notes: '',
    soilType: '',
    irrigationSource: '',
  });

  useEffect(() => {
    const rawUserId = localStorage.getItem('userId');
    const userRole = localStorage.getItem('userRole');

    if (!rawUserId || !userRole) {
      if (onNavigate) onNavigate('farmer-login');
      else window.location.assign('/login/farmer');
      return;
    }

    const currentId = parseInt(rawUserId, 10);
    setUserId(currentId);

    async function loadData() {
      let currentUser = null;
      try {
        currentUser = await api.getUser(currentId);
      } catch (err) {
        console.warn('Could not load user data:', err);
      }

      let regUser = {};
      try {
        const raw = sessionStorage.getItem('registrationUser');
        if (raw) regUser = JSON.parse(raw);
      } catch (e) {
        /* ignore */
      }

      const initialName = cleanName(
        currentUser?.name ||
        (regUser.firstName ? `${regUser.firstName} ${regUser.lastName || ''}` : '') ||
        localStorage.getItem('userName') ||
        ''
      );

      const fp = currentUser?.farmerProfile;
      setSavedProfile(fp || null);
      const isCompleted = Boolean(currentUser?.farmerProfileCompleted);
      setProfileCompleted(isCompleted);

      setFormData({
        fullName: initialName,
        phone: currentUser?.phone || regUser.phone || '',
        email: currentUser?.email || regUser.email || localStorage.getItem('userEmail') || '',
        farmName: fp?.farmName || '',
        villageTown: fp?.location?.villageTown || '',
        district: fp?.location?.district || '',
        state: fp?.location?.state || '',
        pinCode: fp?.location?.pinCode || '',
        farmArea: fp?.farmArea !== undefined && fp?.farmArea !== null ? String(fp.farmArea) : '',
        farmAreaUnit: fp?.farmAreaUnit || 'Acres',
        ownership: fp?.ownership || 'Owned',
        farmingMethod: fp?.farmingMethod || 'Conventional',
        farmingExperience: fp?.farmingExperience !== undefined ? fp.farmingExperience : 5,
        workersRequired: fp?.workersRequired !== undefined ? fp.workersRequired : 2,
        notes: fp?.notes || '',
        soilType: fp?.soilType || '',
        irrigationSource: fp?.irrigationSource || '',
      });
    }

    loadData();
  }, [onNavigate]);

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.fullName.trim()) {
      toast('Please enter your full name', 'error');
      return;
    }
    if (!formData.phone.trim()) {
      toast('Please enter your phone number', 'error');
      return;
    }
    if (!formData.farmName.trim()) {
      toast('Please enter your farm / estate name', 'error');
      return;
    }
    if (!formData.farmArea || !Number.isFinite(Number(formData.farmArea)) || Number(formData.farmArea) <= 0) {
      toast('Please enter a valid farm area greater than zero', 'error');
      return;
    }
    if (!formData.villageTown.trim() || !formData.district.trim() || !formData.state.trim() || !formData.pinCode.trim()) {
      toast('Please complete all farm location fields', 'error');
      return;
    }

    setBusy(true);

    const profilePayload = {
      // The endpoint replaces the whole profile, so start from what is saved.
      ...savedProfile,
      fullName: cleanName(formData.fullName),
      phone: formData.phone.trim(),
      email: formData.email.trim(),
      farmName: formData.farmName.trim(),
      location: {
        villageTown: formData.villageTown.trim(),
        district: formData.district.trim(),
        state: formData.state.trim(),
        pinCode: formData.pinCode.trim(),
      },
      farmArea: Number(formData.farmArea),
      farmAreaUnit: formData.farmAreaUnit,
      ownership: formData.ownership,
      farmingMethod: formData.farmingMethod,
      farmingExperience: parseInt(formData.farmingExperience || '0', 10),
      workersRequired: parseInt(formData.workersRequired || '0', 10),
      notes: formData.notes.trim(),
      soilType: formData.soilType,
      irrigationSource: formData.irrigationSource,
    };

    try {
      if (userId) {
        await api.updateFarmerProfile(userId, profilePayload);
        if (coordinates) await saveFarmCoordinates(coordinates);
      }
      localStorage.setItem('userName', profilePayload.fullName);
      localStorage.setItem('farmerProfileCompleted', 'true');
      sessionStorage.removeItem('registrationUser');

      toast('Farmer profile saved successfully!', 'success');

      setTimeout(() => {
        if (onNavigate) {
          onNavigate('farmer-dashboard');
        } else {
          window.location.assign('/farmer/dashboard');
        }
      }, 800);
    } catch (err) {
      console.error('Failed to complete farmer profile:', err);
      toast(err.message || 'Failed to save farmer profile. Please try again.', 'error');
      setBusy(false);
    }
  };

  const handleBack = (e) => {
    e.preventDefault();
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      window.location.assign('/farmer/dashboard');
    }
  };

  return (
    <div className="complete-farmer-profile-root">
      {/* Top Header Bar */}
      <header className="onboarding-navbar">
        <div className="onboarding-nav-container">
          <div className="nav-brand-group">
            <button
              type="button"
              className="profile-back-btn"
              onClick={handleBack}
              title="Go Back"
              aria-label="Go Back"
            >
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                <line x1="19" y1="12" x2="5" y2="12" />
                <polyline points="12 19 5 12 12 5" />
              </svg>
            </button>
            <div className="brand-logo-wrap">
              <div className="brand-icon">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 2a10 10 0 0 1 10 10c0 5.523-4.477 10-10 10S2 17.523 2 12A10 10 0 0 1 12 2z" />
                  <path d="M12 6v12M6 12h12" />
                </svg>
              </div>
              <div className="brand-text-block">
                <span className="brand-title">FarmOps</span>
                <span className="brand-subtitle">Farm Operations Platform</span>
              </div>
            </div>
          </div>
          <div className={`nav-status-badge${profileCompleted ? ' complete' : ''}`}>
            <span className="pulse-dot" />
            <span className="badge-text">
              {profileCompleted ? 'Profile Complete' : 'Profile Setup Required'}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="onboarding-main-container">
        <div className="onboarding-wrapper">
          {/* Header Hero */}
          <div className="onboarding-hero">
            <div className="hero-tag">Farmer Onboarding</div>
            <h1 className="hero-title">About You and Your Farm</h1>
            <p className="hero-description">
              Tell us who you are and where your farm is located so FarmOps can tailor your dashboard and planning tools.
            </p>
          </div>

          {/* Profile Form Card */}
          <div className="form-sheet-card">
            <form id="completeProfileForm" onSubmit={handleSubmit} noValidate>
              <section className="form-section-pane active">
                <div className="section-pane-header">
                  <div className="section-icon-box">
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                      <circle cx="12" cy="7" r="4" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="section-pane-title">About You &amp; Your Farm</h2>
                    <p className="section-pane-subtitle">
                      Your basic details and farm location used across worker communications, supervisor assignments, and official reports.
                    </p>
                  </div>
                </div>

                <div className="form-layout-vertical">
                  {/* Full Name */}
                  <div className="form-group-field">
                    <label htmlFor="fullName" className="field-label">
                      Full Name <span className="req-indicator">*</span>
                    </label>
                    <div className="input-control-wrap">
                      <svg className="input-leading-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      <input
                        type="text"
                        id="fullName"
                        className="field-input has-icon"
                        required
                        placeholder="Enter your full name"
                        value={formData.fullName}
                        onChange={handleChange}
                        autoComplete="name"
                      />
                    </div>
                    <span className="field-hint">Your legal name or farm owner name as registered.</span>
                  </div>

                  {/* Phone and Email */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="phone" className="field-label">
                        Phone Number <span className="req-indicator">*</span>
                      </label>
                      <div className="input-control-wrap">
                        <svg className="input-leading-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
                        </svg>
                        <input
                          type="tel"
                          id="phone"
                          className="field-input has-icon"
                          required
                          placeholder="10-digit mobile number"
                          value={formData.phone}
                          onChange={handleChange}
                        />
                      </div>
                      <span className="field-hint">For task notifications &amp; supervisor coordination.</span>
                    </div>

                    <div className="form-group-field">
                      <label htmlFor="email" className="field-label">
                        Email Address <span className="opt-indicator">(From Account)</span>
                      </label>
                      <div className="input-control-wrap">
                        <svg className="input-leading-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                          <polyline points="22,6 12,13 2,6" />
                        </svg>
                        <input
                          type="email"
                          id="email"
                          className="field-input has-icon readonly-field"
                          readOnly
                          placeholder="farmer@example.com"
                          value={formData.email}
                        />
                      </div>
                      <span className="field-hint">Linked to your FarmOps account login.</span>
                    </div>
                  </div>

                  {/* Farm Name */}
                  <div className="form-group-field">
                    <label htmlFor="farmName" className="field-label">
                      Farm / Estate Name <span className="req-indicator">*</span>
                    </label>
                    <div className="input-control-wrap">
                      <svg className="input-leading-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                        <polyline points="9 22 9 12 15 12 15 22" />
                      </svg>
                      <input
                        type="text"
                        id="farmName"
                        className="field-input has-icon"
                        required
                        placeholder="e.g. Green Acres Farm, Ramesh Organic Farm"
                        value={formData.farmName}
                        onChange={handleChange}
                      />
                    </div>
                    <span className="field-hint">The primary name for your farm property or land holding.</span>
                  </div>

                  {/* Village / Town and District */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="villageTown" className="field-label">
                        Village / Town <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="text"
                        id="villageTown"
                        className="field-input"
                        required
                        placeholder="e.g. Rampur, Sricity"
                        value={formData.villageTown}
                        onChange={handleChange}
                      />
                    </div>
                    <div className="form-group-field">
                      <label htmlFor="district" className="field-label">
                        District <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="text"
                        id="district"
                        className="field-input"
                        required
                        placeholder="e.g. Tirupati, Nagpur"
                        value={formData.district}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  {/* State and PIN Code */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="state" className="field-label">
                        State <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="text"
                        id="state"
                        className="field-input"
                        required
                        placeholder="e.g. Andhra Pradesh, Maharashtra"
                        value={formData.state}
                        onChange={handleChange}
                      />
                    </div>
                    <div className="form-group-field">
                      <label htmlFor="pinCode" className="field-label">
                        PIN Code <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="text"
                        id="pinCode"
                        className="field-input"
                        required
                        pattern="[0-9]{6}"
                        placeholder="6-digit postal PIN code"
                        maxLength="6"
                        value={formData.pinCode}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                  {/* Farm Area and Unit */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="farmArea" className="field-label">
                        Farm Area <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="number"
                        id="farmArea"
                        className="field-input"
                        required
                        min="0.01"
                        step="any"
                        placeholder="e.g. 5"
                        value={formData.farmArea}
                        onChange={handleChange}
                      />
                      <span className="field-hint">Total area of your farm.</span>
                    </div>

                    <div className="form-group-field">
                      <label htmlFor="farmAreaUnit" className="field-label">
                        Area Unit <span className="req-indicator">*</span>
                      </label>
                      <div className="select-control-wrap">
                        <select
                          id="farmAreaUnit"
                          className="field-select"
                          value={formData.farmAreaUnit}
                          onChange={handleChange}
                          required
                        >
                          <option value="Acres">Acres</option>
                          <option value="Hectares">Hectares</option>
                          <option value="Bigha">Bigha</option>
                          <option value="Gunta">Gunta</option>
                        </select>
                        <svg className="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </div>
                      <span className="field-hint">Unit used for crop acreage allocations.</span>
                    </div>
                  </div>

                  {/* Land Ownership and Farming Method */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="ownership" className="field-label">
                        Land Ownership <span className="req-indicator">*</span>
                      </label>
                      <div className="select-control-wrap">
                        <select
                          id="ownership"
                          className="field-select"
                          value={formData.ownership}
                          onChange={handleChange}
                          required
                        >
                          <option value="Owned">Owned</option>
                          <option value="Leased / Rented">Leased / Rented</option>
                          <option value="Joint / Shared">Joint / Shared</option>
                          <option value="Tenancy">Tenancy</option>
                        </select>
                        <svg className="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </div>
                      <span className="field-hint">Legal ownership status of the farmland.</span>
                    </div>

                    <div className="form-group-field">
                      <label htmlFor="farmingMethod" className="field-label">
                        Farming Method <span className="req-indicator">*</span>
                      </label>
                      <div className="select-control-wrap">
                        <select
                          id="farmingMethod"
                          className="field-select"
                          value={formData.farmingMethod}
                          onChange={handleChange}
                          required
                        >
                          <option value="Conventional">Conventional</option>
                          <option value="Organic Farming">Organic Farming</option>
                          <option value="Natural / Zero-Budget">Natural / Zero-Budget</option>
                          <option value="Integrated / Mixed">Integrated / Mixed</option>
                        </select>
                        <svg className="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* Soil, irrigation and position */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="soilType" className="field-label">Soil Type</label>
                      <div className="select-control-wrap">
                        <select id="soilType" className="field-select" value={formData.soilType} onChange={handleChange}>
                          <option value="">Not sure</option>
                          {SOIL_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="form-group-field">
                      <label htmlFor="irrigationSource" className="field-label">Irrigation</label>
                      <div className="select-control-wrap">
                        <select id="irrigationSource" className="field-select" value={formData.irrigationSource} onChange={handleChange}>
                          <option value="">Not sure</option>
                          {IRRIGATION_TYPES.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </div>
                    </div>
                  </div>
                  <FarmGpsButton value={coordinates} onChange={setCoordinates} />

                  {/* Experience and Workers */}
                  <div className="form-grid-2col">
                    <div className="form-group-field">
                      <label htmlFor="farmingExperience" className="field-label">
                        Experience (Years) <span className="req-indicator">*</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="80"
                        id="farmingExperience"
                        className="field-input"
                        required
                        placeholder="e.g. 5"
                        value={formData.farmingExperience}
                        onChange={handleChange}
                      />
                    </div>

                    <div className="form-group-field">
                      <label htmlFor="workersRequired" className="field-label">
                        Labour Needed <span className="opt-indicator">(Workers)</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="500"
                        id="workersRequired"
                        className="field-input"
                        placeholder="e.g. 4"
                        value={formData.workersRequired}
                        onChange={handleChange}
                      />
                    </div>
                  </div>

                </div>

                {/* Footer Submit */}
                <div className="section-actions-footer">
                  <div className="step-guidance-text">About You &amp; Your Farm</div>
                  <button
                    type="submit"
                    className="btn-complete-action"
                    id="btnSubmitCompleteProfile"
                    disabled={busy}
                  >
                    {busy ? (
                      <>
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="spin-icon">
                          <line x1="12" y1="2" x2="12" y2="6" />
                          <line x1="12" y1="18" x2="12" y2="22" />
                          <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
                          <line x1="16.24" y1="16.24" x2="19.07" y2="19.07" />
                          <line x1="2" y1="12" x2="6" y2="12" />
                          <line x1="18" y1="12" x2="22" y2="12" />
                          <line x1="4.93" y1="19.07" x2="7.76" y2="16.24" />
                          <line x1="16.24" y1="7.76" x2="19.07" y2="4.93" />
                        </svg>
                        <span>Saving Profile...</span>
                      </>
                    ) : (
                      <>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <polyline points="22 4 12 14.01 9 11.01" />
                        </svg>
                        <span>Complete Farmer Profile</span>
                      </>
                    )}
                  </button>
                </div>
              </section>
            </form>
          </div>

          {/* Trust Note */}
          <div className="onboarding-trust-note">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
              <path d="M7 11V7a5 5 0 0 1 10 0v4" />
            </svg>
            <span>Your farm details and phone number are shared with the supervisor you request.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
