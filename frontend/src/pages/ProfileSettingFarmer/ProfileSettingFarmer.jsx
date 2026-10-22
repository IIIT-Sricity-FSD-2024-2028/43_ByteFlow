import { useEffect, useRef, useState } from 'react';
import BackButton from '../../components/BackButton/BackButton';
import Modal from '../../components/Modal/Modal';
import ChangePasswordSection from '../../components/Security/ChangePasswordSection';
import AttendanceLocationCard from '../../components/Settings/AttendanceLocationCard';
import DeleteAccountCard from '../../components/Settings/DeleteAccountCard';
import * as api from '../../services/endpoints';
import './ProfileSettingFarmer.css';

const FALLBACK_USER = {
  name: 'Farmer',
  email: 'farmer@example.com',
  phone: '+91 XXXXX XXXXX',
};

const FALLBACK_FARMER_PROFILE = {
  farmName: 'My Farm',
  location: {
    villageTown: 'Village',
    district: 'District',
    state: 'State',
    pinCode: '',
  },
  farmArea: '2 Acres',
  farmAreaUnit: 'Acres',
  ownership: 'Owned',
  preferredLanguage: 'English',
  farmingExperience: 5,
  farmingMethod: 'Traditional',
  irrigationSource: 'Canal',
  currentSeason: 'Kharif',
  workersRequired: 2,
  requirements: ['Crop Advisory'],
  crops: [
    {
      cropName: 'Wheat',
      variety: 'HD-2967',
      soilType: 'Loamy',
      season: 'Rabi',
      area: 1.5,
    },
    {
      cropName: 'Rice',
      variety: 'Pusa Basmati',
      soilType: 'Clay',
      season: 'Kharif',
      area: 0.5,
    },
  ],
  pastCropsGrown: 'Wheat, Rice, Maize',
  financialCondition: '₹50,000',
  soilColour: 'Brown',
  landProblem: 'Waterlogging during monsoon',
};

const FALLBACK_SUPERVISION = {
  supervisorName: 'Not Assigned',
  supervisorEmail: '—',
  supervisorPhone: '—',
  planTitle: 'No Active Plan',
  price: null,
  status: '—',
};

function getInitials(name) {
  if (!name) return 'FP';
  return name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
}

function formatLocation(location) {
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
  const [userData, setUserData] = useState(FALLBACK_USER);
  const [farmerProfile, setFarmerProfile] = useState(FALLBACK_FARMER_PROFILE);
  const [supervisionDetails, setSupervisionDetails] = useState(FALLBACK_SUPERVISION);
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [toast, setToast] = useState(null);
  const loadedProfileRef = useRef(null);

  // Load the signed-in farmer's real record + supervision state (the V0 page
  // read these from the API; the port previously rendered static fallbacks).
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await api.ensureFarmerUser();
        const userId = parseInt(localStorage.getItem('userId') || '', 10);
        if (!userId) return;
        const user = await api.getUser(userId);
        if (cancelled || !user) return;
        setUserData({
          name: user.name || FALLBACK_USER.name,
          email: user.email || FALLBACK_USER.email,
          phone: user.phone || FALLBACK_USER.phone,
        });
        const storedProfile = user.farmerProfile;
        loadedProfileRef.current = storedProfile && typeof storedProfile === 'object' ? storedProfile : null;
        if (storedProfile && typeof storedProfile === 'object') {
          setFarmerProfile((prev) => ({
            ...prev,
            ...storedProfile,
            location: { ...prev.location, ...(storedProfile.location || {}) },
            farmArea:
              storedProfile.farmArea ||
              (storedProfile.landSize ? `${storedProfile.landSize} Acres` : prev.farmArea),
          }));
        }
        try {
          const sups = await api.getMyFarmerSupervisions();
          const list = Array.isArray(sups) ? sups : [];
          const active =
            list.find((s) => s.status === 'accepted') ||
            list.find((s) => s.status === 'pending');
          if (active && !cancelled) {
            setSupervisionDetails({
              supervisorName: active.supervisorName || FALLBACK_SUPERVISION.supervisorName,
              supervisorEmail: active.supervisorEmail || '—',
              supervisorPhone: active.supervisorPhone || '—',
              planTitle: active.planSnapshot?.title || FALLBACK_SUPERVISION.planTitle,
              price: active.totalPrice ?? active.planSnapshot?.price ?? null,
              status: active.status,
            });
          }
        } catch {
          /* keep fallback supervision card */
        }
      } catch (err) {
        console.warn('Profile settings fell back to default data:', err && err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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
      window.location.href = '../farmer-dashboard/index.html';
    }
  }

  function handleEditProfile() {
    setProfileFormData({
      fullName: userData?.name || '',
      phone: userData?.phone || '',
      preferredLanguage: fp.preferredLanguage || 'English',
    });
    setProfileModalOpen(true);
  }

  function handleCloseProfileModal() {
    setProfileModalOpen(false);
  }

  function handleProfileInputChange(e) {
    const { name, value } = e.target;
    setProfileFormData(prev => ({ ...prev, [name]: value }));
  }

  async function handleSaveProfile(e) {
    e.preventDefault();
    const nextProfile = {
      ...farmerProfile,
      fullName: profileFormData.fullName,
      phone: profileFormData.phone,
      preferredLanguage: profileFormData.preferredLanguage,
    };
    // Never persist the placeholder crops shown before a real profile exists —
    // the backend syncs profile.crops into the live crop records, and saving
    // the fallback created phantom Wheat/Rice records (found in the E2E audit).
    if (!loadedProfileRef.current?.crops) {
      delete nextProfile.crops;
    }
    setUserData(prev => ({
      ...prev,
      name: profileFormData.fullName,
      phone: profileFormData.phone,
    }));
    setFarmerProfile(nextProfile);
    setProfileModalOpen(false);
    try {
      const userId = parseInt(localStorage.getItem('userId') || '', 10);
      if (userId) {
        await api.updateFarmerProfile(userId, nextProfile);
        localStorage.setItem('userName', profileFormData.fullName);
        localStorage.setItem('farmerProfileCompleted', 'true');
      }
      showToast('Profile updated successfully!');
    } catch (err) {
      console.error('Failed to save profile:', err);
      showToast(err.message || 'Failed to save profile', 'error');
    }
  }

  function handleExplorePlans() {
    if (onNavigate) {
      onNavigate('find-supervisor');
    } else {
      window.location.href = '../find-supervisors/index.html';
    }
  }

  function handleOpenFarmModal() {
    setFarmFormData({
      location: farmerProfile.location?.villageTown || '',
      landSize: farmerProfile.farmArea?.replace(' Acres', '') || '2-5',
      soilType: farmerProfile.soilType || 'Alluvial',
      waterSupply: farmerProfile.irrigationSource || 'Canal',
      ownership: farmerProfile.ownership || 'Owned',
      pastCrop: farmerProfile.pastCropsGrown || '',
      financialCondition: farmerProfile.financialCondition || '',
      soilColour: farmerProfile.soilColour || '',
      landProblem: farmerProfile.landProblem || '',
    });
    setFarmModalOpen(true);
  }

  function handleCloseFarmModal() {
    setFarmModalOpen(false);
  }

  function handleFarmInputChange(e) {
    const { name, value } = e.target;
    setFarmFormData(prev => ({ ...prev, [name]: value }));
  }

  async function handleSaveFarmDetails(e) {
    e.preventDefault();
    const nextProfile = {
      ...farmerProfile,
      location: {
        ...farmerProfile.location,
        villageTown: farmFormData.location,
      },
      landSize: farmFormData.landSize,
      farmArea: /Acres$/.test(farmFormData.landSize) ? farmFormData.landSize : `${farmFormData.landSize} Acres`,
      soilType: farmFormData.soilType,
      irrigationSource: farmFormData.waterSupply,
      ownership: farmFormData.ownership,
      pastCropsGrown: farmFormData.pastCrop,
      financialCondition: farmFormData.financialCondition,
      soilColour: farmFormData.soilColour,
      landProblem: farmFormData.landProblem,
    };
    if (!loadedProfileRef.current?.crops) {
      delete nextProfile.crops;
    }
    setFarmerProfile(nextProfile);
    setFarmModalOpen(false);
    try {
      localStorage.setItem(
        'farmDetails',
        JSON.stringify({
          landSize: farmFormData.landSize,
          soilType: farmFormData.soilType,
          waterSupply: farmFormData.waterSupply,
          ownership: farmFormData.ownership,
          pastCrop: farmFormData.pastCrop,
          financialCondition: farmFormData.financialCondition,
        }),
      );
      const userId = parseInt(localStorage.getItem('userId') || '', 10);
      if (userId) await api.updateFarmerProfile(userId, nextProfile);
      showToast('Farm details updated successfully!');
    } catch (err) {
      console.error('Failed to save farm details:', err);
      showToast(err.message || 'Failed to save farm details', 'error');
    }
  }

  function renderCrops() {
    if (!farmerProfile?.crops || farmerProfile.crops.length === 0) {
      if (farmerProfile?.cropsGrown) {
        const list = Array.isArray(farmerProfile.cropsGrown)
          ? farmerProfile.cropsGrown
          : farmerProfile.cropsGrown.split(',');
        return list.map((c, i) => (
          <div key={i} className="crop-item">
            <span>🌾 {c.trim()}</span>
          </div>
        ));
      }
      if (farmerProfile?.pastCropsGrown) {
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
          <strong>🌾 {crop.cropName || 'Crop'}</strong>
          {crop.variety && <span className="crop-variety">({crop.variety})</span>}
          {crop.soilType && <span className="crop-soil">Soil: {crop.soilType}</span>}
        </div>
        <div className="crop-meta">
          <span className="crop-season">{crop.season || 'Kharif'}</span>
          <span className="crop-area">{crop.area} Acres</span>
        </div>
      </div>
    ));
  }

  const name = userData?.name || 'Farmer';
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
        <div className="settings-cards">
          {/* Personal Information Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <div className="profile-header" style={{ margin: 0 }}>
                <div className="profile-avatar" id="avatar">{initials}</div>
                <div className="profile-info">
                  <h2 className="profile-name" id="fullNameDisplay">{name}</h2>
                  <span className="profile-role-badge">Verified Farmer</span>
                </div>
              </div>
              <button className="edit-btn" id="editFullProfileBtn" onClick={handleEditProfile}>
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
                <span className="detail-value" id="email">{userData?.email}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Phone Number</span>
                <span className="detail-value" id="phone">{userData?.phone}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Preferred Language</span>
                <span className="detail-value" id="prefLanguage">{fp.preferredLanguage}</span>
              </div>
            </div>
          </div>

          {/* Farm Information Card */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">🌾 Farm Information</h3>
              <button className="edit-btn" onClick={handleOpenFarmModal}>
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
                <span className="detail-value" id="farmNameVal">{fp.farmName}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Location</span>
                <span className="detail-value" id="farmLocationVal">{formatLocation(fp.location)}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Farm Area</span>
                <span className="detail-value" id="farmAreaVal">{fp.farmArea}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Land Ownership</span>
                <span className="detail-value" id="ownershipVal">{fp.ownership}</span>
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
                <span className="detail-value" id="experienceVal">{fp.farmingExperience ? `${fp.farmingExperience} Years` : '&mdash;'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Farming Method</span>
                <span className="detail-value" id="methodVal">{fp.farmingMethod}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Irrigation Source</span>
                <span className="detail-value" id="irrigationVal">{fp.irrigationSource}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Current Season</span>
                <span className="detail-value" id="seasonVal">{fp.currentSeason}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Workers Required</span>
                <span className="detail-value" id="workersVal">{fp.workersRequired}</span>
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
                    ? fp.requirements.join(' • ')
                    : '&mdash;'}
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
                <span className="detail-value" id="subTotalPrice">{supervisionDetails.price ? `₹${supervisionDetails.price}` : '&mdash;'}</span>
              </div>
              <div className="detail-row">
                <span className="detail-label">Status</span>
                <span className="detail-value" id="subStatus">{supervisionDetails.status}</span>
              </div>
            </div>
          </div>
        </div>
      {/* Security card — change password (Feature 2) */}
          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">🔒 Security</h3>
            </div>
            <ChangePasswordSection />
          </div>

          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">📍 Attendance location</h3>
            </div>
            <AttendanceLocationCard />
          </div>

          <div className="settings-card">
            <div className="farm-card-header">
              <h3 className="card-title">⚠️ Delete account</h3>
            </div>
            <DeleteAccountCard />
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
                <label htmlFor="editLandSize">Land Size</label>
                <select
                  id="editLandSize"
                  name="landSize"
                  className="form-input"
                  value={farmFormData.landSize}
                  onChange={handleFarmInputChange}
                >
                  <option value="1-2">1-2 acres</option>
                  <option value="2-5">2-5 acres</option>
                  <option value="5-10">5-10 acres</option>
                  <option value="10-50">10-50 acres</option>
                  <option value="50+">50+ acres</option>
                </select>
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
              <button type="submit" className="btn btn-primary">Save Changes</button>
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
              <button type="submit" className="btn btn-primary">Save Changes</button>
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