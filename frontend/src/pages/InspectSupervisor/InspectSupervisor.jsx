/**
 * InspectSupervisor — React port of frontend_V0/inspect-supervisor/.
 * Preserves layout, strings, API contracts, validation messages, photo
 * preview-only behavior, and literal out-of-scope redirects exactly.
 * The dead #btnDraft branch is omitted (the button does not exist).
 * The missing '../global/local.css' link is ignored (no styles invented).
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import * as api from '../../services/endpoints';
import { registerSocket, ensureSocketConnected, emit } from '../../services/socket';
import { followUpLimits, inspectionDoneLimits, isInRange, today } from '../../utils/dateLimits';
import styles from './InspectSupervisor.module.css';
import { getSession } from '../../services/storage';

function showDialog(kind, message, options) {
  if (typeof window !== 'undefined' && window.dialog && typeof window.dialog[kind] === 'function') {
    return window.dialog[kind](message, options);
  }
  return Promise.resolve(kind === 'confirm' ? false : undefined);
}

const COMPLIANCE_ITEMS = [
  { value: 'crop_health', title: 'Crop Health Assessment', desc: 'Evaluate crop growth and vitality' },
  { value: 'irrigation', title: 'Irrigation System Check', desc: 'Verify water distribution systems' },
  { value: 'soil_quality', title: 'Soil Quality Analysis', desc: 'Test soil nutrients and composition' },
  { value: 'pest_control', title: 'Pest & Disease Management', desc: 'Check for infestations and diseases' },
  { value: 'equipment', title: 'Equipment & Infrastructure', desc: 'Inspect machinery and structures' },
  { value: 'storage', title: 'Storage Facilities', desc: 'Evaluate storage conditions' },
  { value: 'safety', title: 'Safety Compliance', desc: 'Review safety protocols and equipment' },
  { value: 'documentation', title: 'Documentation & Records', desc: 'Verify record-keeping practices' },
];

function resolveFarmParam(params) {
  if (params && params.farm !== undefined && params.farm !== null && String(params.farm) !== '') {
    return String(params.farm);
  }
  if (typeof window !== 'undefined') {
    return new URLSearchParams(window.location.search).get('farm');
  }
  return null;
}

/** Read a navigation payload that the router carries in the query string. */
function resolveParam(params, key) {
  if (params && params[key] !== undefined && params[key] !== null && String(params[key]) !== '') {
    return String(params[key]);
  }
  if (typeof window !== 'undefined') {
    return new URLSearchParams(window.location.search).get(key);
  }
  return null;
}

function toPositiveInt(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

function stripFarmPrefix(farmParam) {
  if (!farmParam) return '';
  return farmParam.startsWith('farm-') ? farmParam.replace('farm-', '') : farmParam;
}

export default function InspectSupervisor({ onNavigate, params }) {
  const farmParam = useMemo(() => resolveFarmParam(params), [params]);
  const farmerId = useMemo(() => stripFarmPrefix(farmParam), [farmParam]);
  const requestParam = useMemo(() => resolveParam(params, 'request'), [params]);
  const taskParam = useMemo(() => resolveParam(params, 'task'), [params]);
  const inspectionRequestId = useMemo(() => toPositiveInt(requestParam), [requestParam]);
  const linkedTaskId = useMemo(() => toPositiveInt(taskParam), [taskParam]);

  const [farm, setFarm] = useState({
    name: 'Loading...',
    status: 'Active',
    owner: 'Loading...',
    area: '--',
    lastInsp: '--',
  });
  const [inspectionId, setInspectionId] = useState('INS-2024-001');
  const [inspectionDate, setInspectionDate] = useState('');
  const [inspectorName, setInspectorName] = useState('');
  const [weather, setWeather] = useState('sunny');
  const [inspectionType, setInspectionType] = useState('routine');
  const [compliance, setCompliance] = useState([]);
  const [score, setScore] = useState(75);
  const [observations, setObservations] = useState('');
  const [recommendations, setRecommendations] = useState('');
  const [followUpRequired, setFollowUpRequired] = useState('no');
  const [followUpDate, setFollowUpDate] = useState('');
  const [priority, setPriority] = useState('medium');
  const [photos, setPhotos] = useState([]); // { file, preview }
  const [dragOver, setDragOver] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [linkedRequest, setLinkedRequest] = useState(null);
  const [linkedRequestState, setLinkedRequestState] = useState('idle'); // idle | loading | ready | error
  const [showSuccess, setShowSuccess] = useState(false);
  const [successMessage, setSuccessMessage] = useState('Your inspection report has been successfully submitted.');
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [suggestionSubject, setSuggestionSubject] = useState('');
  const [suggestionMessage, setSuggestionMessage] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    const userRole = getSession().role || 'Supervisor';
    registerSocket(userRole);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function loadFarmData() {
      if (!farmParam || farmParam === 'undefined') {
        if (!cancelled) {
          setFarm({
            name: 'No Farm Selected',
            status: 'No Data',
            owner: 'Please select a farm from the dashboard',
            area: '-',
            lastInsp: 'N/A',
          });
        }
        return;
      }
      const id = stripFarmPrefix(farmParam);
      try {
        const farmer = await api.getUser(id);
        if (cancelled) return;
        if (!farmer) {
          setFarm((prev) => ({ ...prev, name: 'Farm Not Found', owner: 'Invalid farm ID' }));
          return;
        }
        setFarm({
          name: `${farmer.name}'s Farm`,
          status: 'Active',
          owner: `Farmer: ${farmer.name}`,
          area: '50 Acres',
          lastInsp: 'Last Insp: N/A',
        });
        const randomId = Math.floor(Math.random() * 9000) + 1000;
        setInspectionId(`INS-2024-${randomId}`);
        setInspectionDate(today());
      } catch (error) {
        console.error('Failed to load farm data:', error);
        if (!cancelled) {
          setFarm((prev) => ({ ...prev, name: 'Error Loading Farm', owner: 'Please try again' }));
        }
      }
    }
    loadFarmData();
    return () => { cancelled = true; };
  }, [farmParam]);

  // Request-linked inspections: the supervisor opened this form from an accepted
  // inspection request, so show the farmer's original ask and carry the ids
  // through to POST /inspections (which closes the request + task).
  useEffect(() => {
    let cancelled = false;
    if (!inspectionRequestId) {
      setLinkedRequest(null);
      setLinkedRequestState('idle');
      return () => { cancelled = true; };
    }

    async function loadLinkedRequest() {
      setLinkedRequestState('loading');
      try {
        const data = await api.getInspectionRequest(inspectionRequestId);
        if (cancelled) return;
        setLinkedRequest(data || null);
        setLinkedRequestState(data ? 'ready' : 'error');
        if (!farmParam || farmParam === 'undefined') {
          setFarm({
            name: data?.farmName || (data?.farmerName ? `${data.farmerName}'s Farm` : 'Inspection request'),
            status: 'Active',
            owner: data?.farmerName ? `Farmer: ${data.farmerName}` : 'Farmer',
            area: '—',
            lastInsp: '—',
          });
          // The farmer's preferred date may still be ahead; a report cannot be.
          const preferred = String(data?.preferredDate || '').slice(0, 10);
          setInspectionDate(isInRange(preferred, inspectionDoneLimits()) ? preferred : today());
        }
      } catch (error) {
        console.error('Failed to load the linked inspection request:', error);
        if (!cancelled) setLinkedRequestState('error');
      }
    }

    loadLinkedRequest();
    return () => { cancelled = true; };
  }, [inspectionRequestId, farmParam]);

  function toggleCompliance(value) {
    setCompliance((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }

  function handleFiles(fileList) {
    Array.from(fileList || []).forEach((file) => {
      if (!file.type || !file.type.startsWith('image/')) return;
      if (file.size > 5 * 1024 * 1024) {
        showDialog('warning', `${file.name} is larger than 5 MB and was skipped.`, { title: 'File too large' });
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        setPhotos((prev) => [...prev, { file, preview: e.target.result }]);
      };
      reader.readAsDataURL(file);
    });
  }

  async function handleCancel() {
    const confirmed = await showDialog('confirm', 'Are you sure you want to cancel? All unsaved changes will be lost.', {
      title: 'Cancel Inspection',
      confirmText: 'Yes, Cancel',
      cancelText: 'Continue Editing',
      destructive: true,
    });
    if (confirmed && onNavigate) onNavigate('supervisor-dashboard');
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (compliance.length === 0) {
      await showDialog('warning', 'Please complete at least one compliance checklist item.', { title: 'Required' });
      return;
    }
    if (!inspectorName) {
      await showDialog('warning', 'Please enter the inspector name.', { title: 'Required' });
      return;
    }

    setSubmitting(true);
    let attachments = [];
    try {
      attachments = await Promise.all(
        photos.map(async ({ file }) => {
          const meta = await api.uploadFile(file);
          return {
            url: meta.url,
            filename: meta.filename,
            originalName: meta.originalName,
            mimetype: meta.mimetype,
            size: meta.size,
            uploadedBy: Number(getSession().userId) || 0,
            uploadedAt: new Date().toISOString(),
          };
        }),
      );
    } catch (err) {
      setSubmitting(false);
      await showDialog('error', err?.message || 'Failed to upload inspection photos.', { title: 'Upload failed' });
      return;
    }

    const formData = {
      farmName: farm.name,
      farmId: farmerId,
      inspectionDate,
      inspectorName,
      weather,
      inspectionType,
      score: parseInt(score, 10) || 0,
      complianceItems: compliance,
      observations,
      recommendations,
      followUpRequired,
      followUpDate: followUpRequired === 'yes' ? followUpDate : null,
      priority,
      submittedAt: new Date().toISOString(),
      status: 'completed',
      attachments,
      // Link the report back to the farmer's request and the supervisor's
      // To-Do task so both are completed by POST /inspections.
      ...(inspectionRequestId ? { inspectionRequestId } : {}),
      ...(linkedTaskId ? { taskId: linkedTaskId } : {}),
    };

    try {
      const result = await api.createInspection(formData);

      if (farmerId) {
        try {
          await api.updateUser(farmerId, { lastInspection: new Date().toISOString().split('T')[0] });
        } catch (err) {
          console.warn('Failed to update farmer inspection date:', err);
        }
      }

      try {
        await ensureSocketConnected();
        emit('inspections:change', { action: 'create', data: result, farmerId });
      } catch (err) {
        console.log('Socket notification failed, dashboard will sync via polling');
      }

      setSubmitting(false);
      setSuccessMessage(`Inspection for ${formData.farmName} submitted with score ${formData.score}%.`);
      setShowSuccess(true);
    } catch (error) {
      console.error('Failed to submit inspection:', error);
      setSubmitting(false);
      await showDialog('error', 'Failed to submit inspection. Please try again.', { title: 'Error' });
    }
  }

  function openSuggestion() {
    if (!farmParam || farmParam === 'undefined') {
      showDialog('warning', 'No farm selected. Please select a farm first.', { title: 'No Farm Selected' });
      return;
    }
    setShowSuggestion(true);
  }

  async function sendSuggestion() {
    const id = stripFarmPrefix(farmParam);
    if (!id) {
      await showDialog('warning', 'No farm selected. Cannot send suggestion.', { title: 'No Farm Selected' });
      return;
    }
    const subject = (suggestionSubject || '').trim();
    const message = (suggestionMessage || '').trim();
    if (!message) {
      await showDialog('warning', 'Please enter a suggestion message.', { title: 'Required' });
      return;
    }
    try {
      await api.createSuggestion({ farmerId: parseInt(id, 10), subject, message });
      await showDialog('success', 'Suggestion sent successfully!', { title: 'Sent' });
      setSuggestionSubject('');
      setSuggestionMessage('');
      setShowSuggestion(false);
    } catch (error) {
      console.error('Failed to send suggestion:', error);
      await showDialog('error', 'Failed to send suggestion. Please try again.', { title: 'Error' });
    }
  }

  function closeSuccessToDashboard() {
    setShowSuccess(false);
    if (onNavigate) onNavigate('supervisor-dashboard', { refreshed: Date.now() });
  }

  return (
    <div className={styles.inspectionWrapper}>
      <header className={styles.inspectionHeader}>
        <div className={styles.headerLeft}>
          <button className={styles.backBtn} onClick={() => onNavigate && onNavigate('supervisor-dashboard')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
            Back to Dashboard
          </button>
        </div>
        <div className={styles.headerCenter}>
          <div className={styles.logo}>
            <svg width="36" height="36" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="10" fill="#EDE9FE" />
              <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#7C3AED" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <h1>Farm Inspection</h1>
        </div>
        <div className={styles.headerRight}>
          <span className={styles.inspectionId} id="inspectionId">{inspectionId}</span>
        </div>
      </header>

      <main className={styles.inspectionMain}>
        <div className={styles.farmInfoCard}>
          <div className={styles.farmIcon}>
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <rect width="48" height="48" rx="12" fill="#EDE9FE" />
              <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={styles.farmDetails}>
            <div className={styles.farmInfoRow}>
              <h2 id="farmName">{farm.name}</h2>
              <span className={styles.statusBadge} id="farmStatus">{farm.status}</span>
            </div>
            <p id="farmOwner">{farm.owner}</p>
            <div className={styles.farmMeta}>
              <span className={styles.metaItem} id="farmArea">{farm.area}</span>
              <span className={styles.metaItem} id="farmLastInsp">{farm.lastInsp}</span>
            </div>
            {inspectionRequestId ? (
              <div className={styles.linkedRequest} data-testid="linked-request">
                {linkedRequestState === 'loading' ? (
                  <span className={styles.linkedRequestMuted}>Loading request details…</span>
                ) : null}
                {linkedRequestState === 'error' ? (
                  <span className={styles.linkedRequestMuted}>
                    Request #{inspectionRequestId} details could not be loaded.
                  </span>
                ) : null}
                {linkedRequest ? (
                  <div className={styles.linkedRequestGrid}>
                    <div><strong>Farmer:</strong> {linkedRequest.farmerName || 'Not provided'}</div>
                    <div><strong>Farm:</strong> {linkedRequest.farmName || farm.name}</div>
                    <div>
                      <strong>Requested date:</strong>{' '}
                      {linkedRequest.preferredDate ? String(linkedRequest.preferredDate).slice(0, 10) : 'Not specified'}
                    </div>
                    <div><strong>Request type:</strong> {linkedRequest.requestType || 'inspection'}</div>
                    {linkedRequest.message ? (
                      <div className={styles.linkedRequestMessage}>
                        <strong>Farmer message:</strong> {linkedRequest.message}
                      </div>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        <form id="inspectionForm" className={styles.inspectionForm} onSubmit={handleSubmit}>
          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                  <line x1="16" y1="2" x2="16" y2="6" />
                  <line x1="8" y1="2" x2="8" y2="6" />
                  <line x1="3" y1="10" x2="21" y2="10" />
                </svg>
              </div>
              <h3>Inspection Details</h3>
            </div>
            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label htmlFor="inspectionDate">Inspection Date</label>
                <input type="date" id="inspectionDate" required {...inspectionDoneLimits()} value={inspectionDate} onChange={(e) => setInspectionDate(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="inspectorName">Inspector Name</label>
                <input type="text" id="inspectorName" placeholder="Enter inspector name" required value={inspectorName} onChange={(e) => setInspectorName(e.target.value)} />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="weather">Weather Conditions</label>
                <select id="weather" value={weather} onChange={(e) => setWeather(e.target.value)}>
                  <option value="sunny">Sunny</option>
                  <option value="cloudy">Cloudy</option>
                  <option value="rainy">Rainy</option>
                  <option value="partly-cloudy">Partly Cloudy</option>
                </select>
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="inspectionType">Inspection Type</label>
                <select id="inspectionType" value={inspectionType} onChange={(e) => setInspectionType(e.target.value)}>
                  <option value="routine">Routine</option>
                  <option value="follow-up">Follow-up</option>
                  <option value="complaint">Complaint-based</option>
                  <option value="emergency">Emergency</option>
                </select>
              </div>
            </div>
          </div>

          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </div>
              <h3>Compliance Checklist</h3>
            </div>
            <div className={styles.checklistGrid}>
              {COMPLIANCE_ITEMS.map((item) => (
                <label className={styles.checklistItem} key={item.value}>
                  <input
                    type="checkbox"
                    name="compliance"
                    value={item.value}
                    checked={compliance.includes(item.value)}
                    onChange={() => toggleCompliance(item.value)}
                  />
                  <span className={styles.checkmark}></span>
                  <div className={styles.checklistContent}>
                    <span className={styles.checklistTitle}>{item.title}</span>
                    <span className={styles.checklistDesc}>{item.desc}</span>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="20" x2="12" y2="10" />
                  <line x1="18" y1="20" x2="18" y2="4" />
                  <line x1="6" y1="20" x2="6" y2="16" />
                </svg>
              </div>
              <h3>Inspection Score</h3>
            </div>
            <div className={styles.scoreSection}>
              <div className={styles.scoreInputGroup}>
                <input type="range" id="inspectionScore" min="0" max="100" value={score} onChange={(e) => setScore(Number(e.target.value))} />
                <div className={styles.scoreDisplay}>
                  <span className={styles.scoreValue} id="scoreValue">{score}</span>
                  <span className={styles.scorePercent}>%</span>
                </div>
              </div>
              <div className={styles.scoreLabels}>
                <span>Poor</span>
                <span>Fair</span>
                <span>Good</span>
                <span>Excellent</span>
              </div>
            </div>
          </div>

          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                  <polyline points="14 2 14 8 20 8" />
                  <line x1="16" y1="13" x2="8" y2="13" />
                  <line x1="16" y1="17" x2="8" y2="17" />
                </svg>
              </div>
              <h3>Observations &amp; Notes</h3>
            </div>
            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <label htmlFor="observations">Key Findings</label>
              <textarea id="observations" rows="4" placeholder="Enter your observations and findings from the inspection..." value={observations} onChange={(e) => setObservations(e.target.value)}></textarea>
            </div>
            <div className={`${styles.formGroup} ${styles.fullWidth}`}>
              <label htmlFor="recommendations">Recommendations</label>
              <textarea id="recommendations" rows="3" placeholder="Enter recommendations for improvement..." value={recommendations} onChange={(e) => setRecommendations(e.target.value)}></textarea>
            </div>
            <div className={styles.formGrid}>
              <div className={styles.formGroup}>
                <label htmlFor="followUpRequired">Follow-up Required?</label>
                <select id="followUpRequired" value={followUpRequired} onChange={(e) => setFollowUpRequired(e.target.value)}>
                  <option value="no">No</option>
                  <option value="yes">Yes</option>
                </select>
              </div>
              {followUpRequired === 'yes' && (
                <div className={styles.formGroup} id="followUpDateGroup">
                  <label htmlFor="followUpDate">Follow-up Date</label>
                  <input type="date" id="followUpDate" {...followUpLimits()} value={followUpDate} onChange={(e) => setFollowUpDate(e.target.value)} />
                </div>
              )}
              <div className={styles.formGroup}>
                <label htmlFor="priority">Priority Level</label>
                <select id="priority" value={priority} onChange={(e) => setPriority(e.target.value)}>
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="critical">Critical</option>
                </select>
              </div>
            </div>
          </div>

          <div className={styles.formSection}>
            <div className={styles.sectionHeader}>
              <div className={styles.sectionIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </div>
              <h3>Photo Evidence (Optional)</h3>
            </div>
            <div
              className={styles.uploadArea}
              id="uploadArea"
              onClick={() => fileInputRef.current && fileInputRef.current.click()}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFiles(e.dataTransfer.files); }}
              style={dragOver ? { borderColor: '#7C3AED', background: '#F5F3FF' } : undefined}
            >
              <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              <p>Click to upload or drag and drop</p>
              <span>PNG, JPG up to 5MB</span>
              <input
                type="file"
                id="photoUpload"
                ref={fileInputRef}
                multiple
                accept="image/*"
                hidden
                onChange={(e) => handleFiles(e.target.files)}
              />
            </div>
            <div className={styles.photoPreview} id="photoPreview">
              {photos.map(({ preview }, idx) => (
                <img key={idx} src={preview} alt={`Inspection evidence ${idx + 1}`} />
              ))}
            </div>
          </div>

          <div className={styles.formActions}>
            <button type="button" className={styles.btnSuggest} id="btnSuggest" onClick={openSuggestion}>Send Suggestion</button>
            <button type="button" className={styles.btnCancel} id="btnCancel" onClick={handleCancel} disabled={submitting}>Cancel</button>
            <button type="submit" className={styles.btnSubmit} id="btnSubmit" disabled={submitting}>Submit Inspection</button>
          </div>
        </form>
      </main>

      <footer className={styles.inspectionFooter}>
        <p>© 2024 AgriTrack Systems. All rights reserved. Enterprise Version 2.4.0</p>
      </footer>

      {showSuccess && (
        <div className={`${styles.successModal} ${styles.active}`} id="successModal" onClick={(e) => { if (e.target === e.currentTarget) closeSuccessToDashboard(); }}>
          <div className={styles.successContent}>
            <div className={styles.successIcon}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <h2>Inspection Submitted!</h2>
            <p id="successMessage">{successMessage}</p>
            <div className={styles.successActions}>
              <button className={styles.btnViewReport} id="btnViewReport" onClick={() => onNavigate && onNavigate('supervisor-analytics')}>View Report</button>
              <button className={styles.btnBackDashboard} id="btnBackDashboard" onClick={closeSuccessToDashboard}>Back to Dashboard</button>
            </div>
          </div>
        </div>
      )}

      {submitting && (
        <div className={`${styles.loadingOverlay} ${styles.active}`} id="loadingOverlay">
          <div className={styles.loadingSpinner}></div>
          <p>Submitting inspection...</p>
        </div>
      )}

      {showSuggestion && (
        <div className={`${styles.suggestionModal} ${styles.active}`} id="suggestionModal" onClick={(e) => { if (e.target === e.currentTarget) setShowSuggestion(false); }}>
          <div className={styles.suggestionContent}>
            <div className={styles.suggestionHeader}>
              <h2>Send Suggestion to Farmer</h2>
              <button className={styles.closeIconBtn} id="closeSuggestionModal" onClick={() => setShowSuggestion(false)}>×</button>
            </div>
            <div className={styles.suggestionBody}>
              <div className={styles.formGroup}>
                <label htmlFor="suggestionSubject">Subject</label>
                <input
                  type="text"
                  id="suggestionSubject"
                  className={styles.formInput}
                  placeholder="e.g., Improve irrigation schedule"
                  value={suggestionSubject}
                  onChange={(e) => setSuggestionSubject(e.target.value)}
                />
              </div>
              <div className={styles.formGroup}>
                <label htmlFor="suggestionMessage">Message *</label>
                <textarea
                  id="suggestionMessage"
                  className={styles.formTextarea}
                  rows="4"
                  placeholder="Enter your suggestion for the farmer..."
                  value={suggestionMessage}
                  onChange={(e) => setSuggestionMessage(e.target.value)}
                ></textarea>
              </div>
            </div>
            <div className={styles.suggestionActions}>
              <button className={styles.btnCancel} id="cancelSuggestion" onClick={() => setShowSuggestion(false)}>Cancel</button>
              <button className={styles.btnSubmit} id="sendSuggestion" onClick={sendSuggestion}>Send Suggestion</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
