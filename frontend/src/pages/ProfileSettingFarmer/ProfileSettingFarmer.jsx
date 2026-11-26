import { useContext, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import BackButton from '../../components/BackButton/BackButton';
import Modal from '../../components/Modal/Modal';
import ChangePasswordSection from '../../components/Security/ChangePasswordSection';
import PlotsSoilCard from '../../features/cropPlanning/PlotsSoilCard';
import AttendanceLocationCard from '../../components/Settings/AttendanceLocationCard';
import DeleteAccountCard from '../../components/Settings/DeleteAccountCard';
import { AuthContext } from '../../features/auth/AuthContext';
import { formatArea } from '../../features/farmWeather/constants';
import {
  currentUserSlice,
  fetchCurrentUser,
  fetchMyFarmerSupervisions,
  selectCurrentUser,
  selectCurrentUserState,
} from '../../features/farmerDashboard/farmerDashboardSlices';
import './ProfileSettingFarmer.css';
import { goTo } from '../../services/navigation';

function getInitials(name) {
  if (!name) return 'FP';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function displayValue(value) {
  if (value === undefined || value === null || value === '') return '—';
  if (Array.isArray(value)) return value.map(displayValue).join(' • ');
  if (typeof value === 'object') return JSON.stringify(value);
  return value;
}

function formatLocation(location) {
  if (typeof location === 'string') return location || '—';
  if (!location) return '—';
  const parts = [
    location.villageTown,
    location.district,
    location.state,
    location.pinCode,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(', ') : '—';
}

export default function ProfileSettingFarmer({ onNavigate }) {
  const dispatch = useDispatch();
  const { syncUser } = useContext(AuthContext);
  const currentUserState = useSelector(selectCurrentUserState);
  const supervisionState = useSelector((state) => state.farmerSupervision);
  const userData = useSelector(selectCurrentUser) || {};
  const farmerProfile = userData.farmerProfile && typeof userData.farmerProfile === 'object'
    ? userData.farmerProfile
    : {};
  const activeSupervision = (supervisionState.myRequests || []).find((item) => item.status === 'accepted')
    || (supervisionState.myRequests || []).find((item) => item.status === 'pending');
  const supervisionDetails = {
    supervisorName: activeSupervision?.supervisorName || '—',
    supervisorEmail: activeSupervision?.supervisorEmail || '—',
    supervisorPhone: activeSupervision?.supervisorPhone || '—',
    planTitle: activeSupervision?.planSnapshot?.title || '—',
    price: activeSupervision?.totalPrice ?? activeSupervision?.planSnapshot?.price ?? null,
    status: activeSupervision?.status || '—',
  };
  const profileSaving = currentUserState.mutationStatus === 'saving';
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const [farmTouched, setFarmTouched] = useState({});
  const [profileTouched, setProfileTouched] = useState({});
  const profileSubmittingRef = useRef(false);

  useEffect(() => {
    if (currentUserState.status === 'idle') dispatch(fetchCurrentUser());
    if (supervisionState.myRequestsStatus === 'idle') dispatch(fetchMyFarmerSupervisions());
  }, [currentUserState.status, dispatch, supervisionState.myRequestsStatus]);

  useEffect(() => {
    dispatch(currentUserSlice.clearMutationState());
    return () => dispatch(currentUserSlice.clearMutationState());
  }, [dispatch]);

  const [farmFormData, setFarmFormData] = useState({
    location: '',
    landSize: '1-2',
    soilType: 'Alluvial',
    waterSupply: 'Canal',
    ownership: 'Owned',
    pastCrop: '',
    financialCondition: '',
    soilColour: '',
    landProblem: '',
  });

  const [profileFormData, setProfileFormData] = useState({
    fullName: '',
    phone: '',
    preferredLanguage: 'English',
  });

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }

  function handleBack() {
    if (onNavigate) {
      onNavigate('farmer-dashboard');
    } else {
      goTo('/farmer/dashboard');
    }
  }

  function handleEditProfile() {
    setProfileFormData({
      fullName: userData?.name || '',
      phone: userData?.phone || '',
      preferredLanguage: farmerProfile.preferredLanguage || 'English',
    });
    setProfileTouched({});
    setProfileModalOpen(true);
  }

  function handleCloseProfileModal() {
    setProfileModalOpen(false);
  }

  function handleProfileInputChange(e) {
    const { name, value } = e.target;
    setProfileFormData(prev => ({ ...prev, [name]: value }));
    setProfileTouched((prev) => ({ ...prev, [name]: true }));
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    if (profileSubmittingRef.current || profileSaving) return;
    const fullName = profileFormData.fullName.trim().replace(/\s+/g, ' ');
    const phone = profileFormData.phone.trim();
    if (fullName.length < 2 || fullName.length > 80) {
      showToast('Name must be between 2 and 80 characters.', 'error');
      return;
    }
    if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      showToast('Enter a valid phone number.', 'error');
      return;
    }
    if (!userData.id) {
      showToast('Could not identify the signed-in farmer.', 'error');
      return;
    }
    if (
      fullName === userData.name &&
      phone === userData.phone &&
      (!profileTouched.preferredLanguage || profileFormData.preferredLanguage === farmerProfile.preferredLanguage)
    ) {
      return;
    }
    const nextProfile = {
      ...farmerProfile,
      fullName,
      phone,
    };
    if (farmerProfile.preferredLanguage !== undefined || profileTouched.preferredLanguage) {
      nextProfile.preferredLanguage = profileFormData.preferredLanguage;
    }
    profileSubmittingRef.current = true;
    try {
      const updatedUser = await dispatch(currentUserSlice.updateFarmerProfile({ id: userData.id, profile: nextProfile })).unwrap();
      syncUser(updatedUser);
      setProfileModalOpen(false);
      showToast('Profile updated successfully!');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Failed to save profile', 'error');
    } finally {
      profileSubmittingRef.current = false;
    }
  }

  function handleExplorePlans() {
    if (onNavigate) {
      onNavigate('find-supervisor');
    } else {
      goTo('/farmer/supervisors');
    }
  }

  function handleOpenFarmModal() {
    const area = farmerProfile.farmArea ?? farmerProfile.landSize;
    setFarmFormData({
      location: farmerProfile.location?.villageTown || (typeof farmerProfile.location === 'string' ? farmerProfile.location : ''),
      landSize: area == null ? '' : String(area).replace(/\s*acres?$/i, ''),
      soilType: farmerProfile.soilType || '',
      waterSupply: farmerProfile.irrigationSource || '',
      ownership: farmerProfile.ownership || 'Owned',
      pastCrop: farmerProfile.pastCropsGrown || '',
      financialCondition: farmerProfile.financialCondition || '',
      soilColour: farmerProfile.soilColour || '',
      landProblem: farmerProfile.landProblem || '',
    });
    setFarmTouched({});
    setFarmModalOpen(true);
  }

  function handleCloseFarmModal() {
    setFarmModalOpen(false);
  }

  function handleFarmInputChange(e) {
    const { name, value } = e.target;
    setFarmFormData(prev => ({ ...prev, [name]: value }));
    setFarmTouched((prev) => ({ ...prev, [name]: true }));
  }

  async function handleSaveFarmDetails(e) {
    e.preventDefault();
    if (profileSubmittingRef.current || profileSaving) return;
    if (!userData.id) {
      showToast('Could not identify the signed-in farmer.', 'error');
      return;
    }
    if (!Object.values(farmTouched).some(Boolean)) {
      showToast('Change a field before saving.', 'error');
      return;
    }
    const nextProfile = { ...farmerProfile };
    delete nextProfile.fullName;
    delete nextProfile.phone;
    if (farmTouched.location) {
      nextProfile.location = {
        ...(farmerProfile.location && typeof farmerProfile.location === 'object' ? farmerProfile.location : {}),
        villageTown: farmFormData.location.trim(),
      };
    }
    if (farmTouched.landSize) {
      const acres = parseFloat(String(farmFormData.landSize).replace(/\s*acres?$/i, ''));
      if (!Number.isFinite(acres) || acres <= 0) {
        showToast('Enter your total land area as a number greater than zero.', 'error');
        return;
      }
      nextProfile.landSize = farmFormData.landSize;
      nextProfile.farmArea = /Acres$/.test(farmFormData.landSize)
        ? farmFormData.landSize
        : `${farmFormData.landSize} Acres`;
    }
    const farmFieldMap = {
      soilType: 'soilType',
      waterSupply: 'irrigationSource',
      ownership: 'ownership',
      pastCrop: 'pastCropsGrown',
      financialCondition: 'financialCondition',
      soilColour: 'soilColour',
      landProblem: 'landProblem',
    };
    Object.entries(farmFieldMap).forEach(([formField, profileField]) => {
      if (farmTouched[formField]) nextProfile[profileField] = farmFormData[formField];
    });
    profileSubmittingRef.current = true;
    try {
      const updatedUser = await dispatch(currentUserSlice.updateFarmerProfile({ id: userData.id, profile: nextProfile })).unwrap();
      syncUser(updatedUser);
      setFarmModalOpen(false);
      showToast('Farm details updated successfully!');
    } catch (err) {
      showToast(typeof err === 'string' ? err : err?.message || 'Failed to save farm details', 'error');
    } finally {
      profileSubmittingRef.current = false;
    }
  }

  function renderCrops() {
    if (!Array.isArray(farmerProfile?.crops) || farmerProfile.crops.length === 0) {
      if (farmerProfile?.cropsGrown) {
        const list = Array.isArray(farmerProfile.cropsGrown)
          ? farmerProfile.cropsGrown
          : farmerProfile.cropsGrown.split(',');
        return list.map((c, i) => (
          <div key={i} className="crop-item">
            <span>🌾 {typeof c === 'string' ? c.trim() : c?.cropName || c?.name || '—'}</span>
          </div>
        ));
      }
      if (typeof farmerProfile?.pastCropsGrown === 'string' && farmerProfile.pastCropsGrown) {
        const list = farmerProfile.pastCropsGrown.split(',');
        return list.map((c, i) => (
          <div key={i} className="crop-item">
            <span>🌾 {c.trim()}</span>
          </div>
        ));
      }
      return <span className="detail-value">&mdash;</span>;
    }

    return farmerProfile.crops.map((crop, index) => (
      <div key={index} className="crop-item">
        <div className="crop-info">
          <strong>🌾 {displayValue(crop?.cropName || crop?.name)}</strong>
          {crop?.variety && <span className="crop-variety">({displayValue(crop.variety)})</span>}
          {crop?.soilType && <span className="crop-soil">Soil: {displayValue(crop.soilType)}</span>}
        </div>
        <div className="crop-meta">
          <span className="crop-season">{displayValue(crop?.season)}</span>
          <span className="crop-area">{displayValue(crop?.area)} Acres</span>
        </div>
      </div>
    ));
  }

  const name = userData?.name || '—';
  const initials = getInitials(name);
  const fp = farmerProfile;

  return (
    <div className="profile-setting-farmer">
      <header className="page-header">
        <div className="page-header-content">
          <div className="header-left">
            <BackButton onClick={handleBack} />
            <div className="header-title-group">
              <h1 className="page-title">Profile Settings</h1>
              
            </div>
          </div>
        </div>
      </header>

      <main className="main-content">
        {currentUserState.status === 'loading' && <p role="status">Loading farmer profile…</p>}
        {currentUserState.error && <p role="alert">{currentUserState.error}</p>}
        {supervisionState.myRequestsError && <p role="alert">{supervisionState.myRequestsError}</p>}
        <div className="settings-cards">
          {/* Personal Information Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <div className="profile-header" style={{ margin: 0 }}>
                <div className="profile-avatar" id="avatar">{initials}</div>
                <div className="profile-info">
                  <h2 className="profile-name" id="fullNameDisplay">{name}</h2>
                  <span className="profile-role-badge">{displayValue(userData.role)}</span>
                </div>
              </div>
              <button
                className="edit-btn"
                id="editFullProfileBtn"
                onClick={handleEditProfile}
                disabled={currentUserState.status !== 'ready' || profileSaving}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit Profile
              </button>
            </div>
            <div className="settings-form">
              <div className="detail-row">
                <span className="detail-label">Full Name</span>
                <span className="detail-value" id="fullName">{name}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Email Address</span>
                <span className="detail-value" id="email">{displayValue(userData.email)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Phone Number</span>
                <span className="detail-value" id="phone">{displayValue(userData.phone)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Preferred Language</span>
                <span className="detail-value" id="prefLanguage">{displayValue(fp.preferredLanguage)}</span>
              </div>
            </div>
          </div>

          {/* Farm Information Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">🌾 Farm Information</h3>
              <button
                className="edit-btn"
                onClick={handleOpenFarmModal}
                disabled={currentUserState.status !== 'ready' || profileSaving}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
                Edit Farm Details
              </button>
            </div>
            <div className="farm-details">
              <div className="detail-row">
                <span className="detail-label">Farm Name</span>
                <span className="detail-value" id="farmNameVal">{displayValue(fp.farmName)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Location</span>
                <span className="detail-value" id="farmLocationVal">{formatLocation(fp.location)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Farm Area</span>
                <span className="detail-value" id="farmAreaVal">{formatArea(fp.farmArea, fp.farmAreaUnit)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Land Ownership</span>
                <span className="detail-value" id="ownershipVal">{displayValue(fp.ownership)}</span>
              </div>
              <div className="detail-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
                <span className="detail-label">Crops & Land Allocation</span>
                <div id="cropsDisplayContainer" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '8px', marginTop: '4px' }}>
                  {renderCrops()}
                </div>
              </div>
            </div>
          </div>

          {/* Operational & Farming Details Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">🚜 Farming Operations</h3>
            </div>
            <div className="farm-details">
              <div className="detail-row">
                <span className="detail-label">Farming Experience</span>
                <span className="detail-value" id="experienceVal">{fp.farmingExperience ? `${fp.farmingExperience} Years` : '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Farming Method</span>
                <span className="detail-value" id="methodVal">{displayValue(fp.farmingMethod)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Irrigation Source</span>
                <span className="detail-value" id="irrigationVal">{displayValue(fp.irrigationSource)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Current Season</span>
                <span className="detail-value" id="seasonVal">{displayValue(fp.currentSeason)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Workers Required</span>
                <span className="detail-value" id="workersVal">{displayValue(fp.workersRequired)}</span>
              </div>
            </div>
          </div>

          {/* Operational Support Requirements Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">📋 Support & Advisory Requirements</h3>
            </div>
            <div className="farm-details">
              <div className="detail-row">
                <span className="detail-label">Needed Support</span>
                <span className="detail-value" id="requirementsVal">
                  {Array.isArray(fp.requirements) && fp.requirements.length > 0
                    ? fp.requirements.map(displayValue).join(' • ')
                    : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* Subscription & Supervisor Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">👨‍🌾 Supervisor & Plan Details</h3>
              <button className="edit-btn" id="renewSubscriptionBtn" onClick={handleExplorePlans}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M23 4v6h-6M1 20v-6h6" />
                  <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
                </svg>
                Explore Plans
              </button>
            </div>
            <div className="farm-details" id="supervisorDetailsBox">
              <div className="detail-row">
                <span className="detail-label">Assigned Supervisor</span>
                <span className="detail-value" id="supName">{supervisionDetails.supervisorName}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Supervisor Email</span>
                <span className="detail-value" id="supEmail">{supervisionDetails.supervisorEmail}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Supervisor Phone</span>
                <span className="detail-value" id="supPhone">{supervisionDetails.supervisorPhone}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Active Plan</span>
                <span className="detail-value" id="subPackage">{supervisionDetails.planTitle}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Plan Price</span>
                <span className="detail-value" id="subTotalPrice">{supervisionDetails.price ? `₹${supervisionDetails.price}` : '—'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Status</span>
                <span className="detail-value" id="subStatus">{supervisionDetails.status}</span>
              </div>
            </div>
          </div>
        </div>
          <PlotsSoilCard />

      {/* Security card — change password (Feature 2) */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">🔒 Security</h3>
            </div>
            <ChangePasswordSection role={userData.role} />
          </div>

          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">📍 Farm location</h3>
            </div>
            <AttendanceLocationCard />
          </div>

          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">⚠️ Delete account</h3>
            </div>
            <DeleteAccountCard role={userData.role} />
          </div>
      </main>

      {/* Farm Details Modal */}
      <Modal
        id="farmDetailsModal"
        active={farmModalOpen}
        onClose={handleCloseFarmModal}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h3 className="modal-title">Edit Farm Details</h3>
            <button className="modal-close" onClick={handleCloseFarmModal}>&times;</button>
          </div>
          <form id="farmDetailsForm" onSubmit={handleSaveFarmDetails}>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="editLocation">Location</label>
                <input
                  type="text"
                  id="editLocation"
                  name="location"
                  className="form-input"
                  placeholder="Enter farm location"
                  value={farmFormData.location}
                  onChange={handleFarmInputChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="editLandSize">
                  Land Size <span aria-hidden="true" style={{ color: '#b91c1c' }}>*</span>
                </label>
                <input
                  id="editLandSize"
                  name="landSize"
                  className="form-input"
                  placeholder="e.g. 5"
                  pattern="([0-9]*[.])?[0-9]+|[0-9]+-[0-9]+|50[+]"
                  title="Enter the land area as a number"
                  value={farmFormData.landSize}
                  onChange={handleFarmInputChange}
                  required
                />
                <small style={{ color: '#6B7280' }}>
                  Your total landholding. Crops you plan must fit within it.
                </small>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="editSoilType">Soil Type</label>
                <select
                  id="editSoilType"
                  name="soilType"
                  className="form-input"
                  value={farmFormData.soilType}
                  onChange={handleFarmInputChange}
                >
                  <option value="">Not sure</option>
                  <option value="Alluvial">Alluvial</option>
                  <option value="Black">Black</option>
                  <option value="Red">Red</option>
                  <option value="Laterite">Laterite</option>
                  <option value="Sandy">Sandy</option>
                  <option value="Clay">Clay</option>
                  <option value="Loamy">Loamy</option>
                  <option value="Peaty">Peaty</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="editWaterSupply">Water Supply</label>
                <select
                  id="editWaterSupply"
                  name="waterSupply"
                  className="form-input"
                  value={farmFormData.waterSupply}
                  onChange={handleFarmInputChange}
                >
                  <option value="">Not sure</option>
                  <option value="Canal">Canal</option>
                  <option value="Borewell">Borewell</option>
                  <option value="Well">Well</option>
                  <option value="Rain-fed">Rain-fed</option>
                  <option value="Drip Irrigation">Drip Irrigation</option>
                  <option value="Pond / Tank">Pond / Tank</option>
                  <option value="Other">Other</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="editOwnership">Land Ownership</label>
                <select
                  id="editOwnership"
                  name="ownership"
                  className="form-input"
                  value={farmFormData.ownership}
                  onChange={handleFarmInputChange}
                >
                  <option value="Owned">Owned</option>
                  <option value="Leased">Leased</option>
                  <option value="Rented">Rented</option>
                  <option value="Joint">Joint / Shared</option>
                  <option value="Government Allotted">Government Allotted</option>
                </select>
              </div>
              <div className="form-group">
                <label htmlFor="editPastCrop">General Crop Grown in Past</label>
                <input
                  type="text"
                  id="editPastCrop"
                  name="pastCrop"
                  className="form-input"
                  placeholder="Enter crop grown in past"
                  value={farmFormData.pastCrop}
                  onChange={handleFarmInputChange}
                />
              </div>
            </div>
            <div className="form-row">
              <div className="form-group">
                <label htmlFor="editFinancialCondition">Spending in Farming</label>
                <input
                  type="text"
                  id="editFinancialCondition"
                  name="financialCondition"
                  className="form-input"
                  placeholder="Enter amount spent in farming"
                  value={farmFormData.financialCondition}
                  onChange={handleFarmInputChange}
                />
              </div>
              <div className="form-group">
                <label htmlFor="editSoilColour">Soil Colour</label>
                <input
                  type="text"
                  id="editSoilColour"
                  name="soilColour"
                  className="form-input"
                  placeholder="Enter soil colour"
                  value={farmFormData.soilColour}
                  onChange={handleFarmInputChange}
                />
              </div>
            </div>
            <div className="form-group">
              <label htmlFor="editLandProblem">Problem with Land</label>
              <textarea
                id="editLandProblem"
                name="landProblem"
                className="form-input form-textarea"
                rows="3"
                placeholder="e.g. waterlogging, salinity, erosion..."
                value={farmFormData.landProblem}
                onChange={handleFarmInputChange}
              />
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={handleCloseFarmModal}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                {profileSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {/* Edit Profile Modal */}
      <Modal
        id="profileDetailsModal"
        active={profileModalOpen}
        onClose={handleCloseProfileModal}
      >
        <div className="modal-content">
          <div className="modal-header">
            <h3 className="modal-title">Edit Profile</h3>
            <button className="modal-close" onClick={handleCloseProfileModal}>&times;</button>
          </div>
          <form id="profileDetailsForm" onSubmit={handleSaveProfile}>
            <div className="form-group">
              <label htmlFor="editFullName">Full Name</label>
              <input
                type="text"
                id="editFullName"
                name="fullName"
                className="form-input"
                placeholder="Enter your full name"
                value={profileFormData.fullName}
                onChange={handleProfileInputChange}
                required
                minLength={2}
                maxLength={80}
              />
            </div>
            <div className="form-group">
              <label htmlFor="editPhone">Phone Number</label>
              <input
                type="tel"
                id="editPhone"
                name="phone"
                className="form-input"
                placeholder="Enter phone number"
                value={profileFormData.phone}
                onChange={handleProfileInputChange}
                required
                maxLength={20}
              />
            </div>
            <div className="form-group">
              <label htmlFor="editPreferredLanguage">Preferred Language</label>
              <select
                id="editPreferredLanguage"
                name="preferredLanguage"
                className="form-input"
                value={profileFormData.preferredLanguage}
                onChange={handleProfileInputChange}
              >
                <option value="English">English</option>
                <option value="Hindi">Hindi (हिंदी)</option>
                <option value="Telugu">Telugu (తెలుగు)</option>
                <option value="Tamil">Tamil (தமிழ்)</option>
                <option value="Marathi">Marathi (मराठी)</option>
                <option value="Punjabi">Punjabi (ਪੰਜਾਬੀ)</option>
                <option value="Gujarati">Gujarati (ગુજરાતી)</option>
                <option value="Bengali">Bengali (বাংলা)</option>
                <option value="Kannada">Kannada (ಕನ್ನಡ)</option>
                <option value="Malayalam">Malayalam (മലയാളം)</option>
                <option value="Odia">Odia (ଓଡ଼ିଆ)</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div className="modal-actions">
              <button type="button" className="btn btn-secondary" onClick={handleCloseProfileModal}>Cancel</button>
              <button type="submit" className="btn btn-primary" disabled={profileSaving}>
                {profileSaving ? 'Saving…' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      </Modal>

      {toast && (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}