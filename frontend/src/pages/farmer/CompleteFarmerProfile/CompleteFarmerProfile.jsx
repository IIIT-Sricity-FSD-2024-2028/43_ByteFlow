import React, { useState, useEffect } from 'react';
import * as api from '../../../services/endpoints';
import { showToast } from '../../../components/feedback/Toast';
import { AREA_UNITS, INDIAN_STATES } from '../../../features/farmWeather/constants';
import './CompleteFarmerProfile.css';
import { getSession, patchSessionUser } from '../../../services/storage';
import { goTo } from '../../../services/navigation';
import FarmLocationPicker from './FarmLocationPicker';
import {
  confirmFarmLocation,
  getFarmLocation,
} from '../../../features/farmLocation/api';

const toast = (msg, type) => (window.showToast || showToast)(msg, type);

export default function CompleteFarmerProfile({ onNavigate }) {
  const [userId, setUserId] = useState(null);
  const [profileCompleted, setProfileCompleted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [savedProfile, setSavedProfile] = useState(null);
  const [coordinates, setCoordinates] = useState(null);

  // Form State
  // Only the farm location is asked here. Name and phone come from the account;
  // the other farm details are optional and edited in Profile settings.
  const [formData, setFormData] = useState({
    villageTown: '',
    district: '',
    state: '',
    pinCode: '',
    farmArea: '',
    farmAreaUnit: 'Acres',
  });

  useEffect(() => {
    const { userId: rawUserId, role: userRole } = getSession();

    if (!rawUserId || !userRole) {
      if (onNavigate) onNavigate('farmer-login');
      else goTo('/login');
      return;
    }

    const currentId = Number(rawUserId);
    setUserId(currentId);

    async function loadData() {
      let currentUser = null;
      try {
        currentUser = await api.getUser(currentId);
      } catch (err) {
        console.warn('Could not load user data:', err);
      }

      const fp = currentUser?.farmerProfile;
      setSavedProfile(fp || null);
      const isCompleted = Boolean(currentUser?.farmerProfileCompleted);
      setProfileCompleted(isCompleted);

      setFormData({
        villageTown: fp?.location?.villageTown || '',
        district: fp?.location?.district || '',
        state: fp?.location?.state || '',
        pinCode: fp?.location?.pinCode || '',
        farmArea: fp?.farmArea !== undefined && fp?.farmArea !== null ? String(fp.farmArea) : '',
        farmAreaUnit: fp?.farmAreaUnit || 'Acres',
      });

      // Hydrate an already-confirmed position so editing shows the real point
      // rather than starting blank.
      try {
        const saved = await getFarmLocation();
        if (saved && saved.confirmed) {
          setCoordinates({
            latitude: saved.latitude,
            longitude: saved.longitude,
            source: saved.source || 'MANUAL',
          });
        }
      } catch {
        // A missing location is normal on first visit.
      }
    }

    loadData();
  }, [onNavigate]);

  const handleChange = (e) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.villageTown.trim() || !formData.district.trim() || !formData.state.trim()) {
      toast('Please enter your village / town, district and state', 'error');
      return;
    }
    if (!/^[1-9][0-9]{5}$/.test(formData.pinCode.trim())) {
      toast('PIN code must be 6 digits', 'error');
      return;
    }
    if (!formData.farmArea || !Number.isFinite(Number(formData.farmArea)) || Number(formData.farmArea) <= 0) {
      toast('Please enter a valid farm area greater than zero', 'error');
      return;
    }
    // The farm position is mandatory: discovery is matched against it.
    const hasPoint =
      coordinates &&
      Number.isFinite(Number(coordinates.latitude)) &&
      Number.isFinite(Number(coordinates.longitude)) &&
      coordinates.latitude !== '' &&
      coordinates.longitude !== '';
    if (!hasPoint) {
      toast('Set your farm position with "Use my current location" or enter the coordinates manually', 'error');
      return;
    }
    if (
      Number(coordinates.latitude) < -90 || Number(coordinates.latitude) > 90 ||
      Number(coordinates.longitude) < -180 || Number(coordinates.longitude) > 180
    ) {
      toast('The farm coordinates are outside the valid range', 'error');
      return;
    }

    setBusy(true);

    const profilePayload = {
      // The endpoint replaces the whole profile, so start from what is saved.
      ...savedProfile,
      location: {
        villageTown: formData.villageTown.trim(),
        district: formData.district.trim(),
        state: formData.state.trim(),
        pinCode: formData.pinCode.trim(),
      },
      farmArea: Number(formData.farmArea),
      farmAreaUnit: formData.farmAreaUnit,
    };

    try {
      if (userId) {
        // Persist the descriptive profile first, then the authoritative
        // coordinates. confirmFarmLocation mirrors the address into the same
        // profile row, so the two can never disagree.
        await api.updateFarmerProfile(userId, profilePayload);
        await confirmFarmLocation({
          latitude: Number(coordinates.latitude),
          longitude: Number(coordinates.longitude),
          source: coordinates.source || 'MANUAL',
          villageTown: formData.villageTown.trim(),
          district: formData.district.trim(),
          state: formData.state.trim(),
          pinCode: formData.pinCode.trim(),
        });
      }
      patchSessionUser({ farmerProfileCompleted: true });

      toast('Farm location saved', 'success');

      setTimeout(() => {
        // Next step is supervisor discovery, which reads the saved position.
        if (onNavigate) {
          onNavigate('farmer-supervisors');
        } else {
          goTo('/farmer/supervisors');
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
      goTo('/farmer/dashboard');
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
            <h1 className="hero-title">Where Is Your Farm?</h1>
            <p className="hero-description">
              Your farm location is all we need before you choose a supervisor. You can add other farm details later in your profile.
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
                    <h2 className="section-pane-title">Farm Location</h2>
                    <p className="section-pane-subtitle">
                      Shared with the supervisor you request, for weather warnings and planning for your region.
                    </p>
                  </div>
                </div>

                <div className="form-layout-vertical">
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
                      <div className="select-control-wrap">
                        <select id="state" className="field-select" required value={formData.state} onChange={handleChange}>
                          <option value="">Select state</option>
                          {formData.state && !INDIAN_STATES.includes(formData.state) && <option value={formData.state}>{formData.state}</option>}
                          {INDIAN_STATES.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                      </div>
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
                          {AREA_UNITS.map((option) => <option key={option} value={option}>{option}</option>)}
                        </select>
                        <svg className="select-arrow-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                          <path d="M6 9l6 6 6-6" />
                        </svg>
                      </div>
                      <span className="field-hint">Used to price supervision plans.</span>
                    </div>
                  </div>

                  <FarmLocationPicker
                    value={coordinates}
                    onChange={setCoordinates}
                    disabled={busy}
                  />

                </div>

                {/* Footer Submit */}
                <div className="section-actions-footer">
                  <div className="step-guidance-text">Farm Location</div>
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
                        <span>Save Farm Location</span>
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
            <span>Your farm location and phone number are shared with the supervisor you request.</span>
          </div>
        </div>
      </main>
    </div>
  );
}
