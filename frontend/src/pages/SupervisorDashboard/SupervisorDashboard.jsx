/**
 * SupervisorDashboard — React port of frontend_V0/supervisor-dashboard/.
 * Preserves layout, strings, API contracts, toasts, socket subscriptions,
 * timers, and out-of-scope literal redirects exactly.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import * as api from '../../services/endpoints';
import { invalidateCacheFor } from '../../services/apiClient';
import { LANDING_URL, clearSession, getSession } from '../../services/storage';
import { registerSocket, on, off } from '../../services/socket';
import WeatherAlertsButton from '../../features/farmWeather/WeatherAlertsButton';
import { formatArea } from '../../features/farmWeather/constants';
import { fetchPlans, selectCropPlanning } from '../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../features/cropPlanning/useCropPlanningPage';
import { formatDate } from '../../features/cropPlanning/logic/sowing';
import { taskDeadlineLimits } from '../../utils/dateLimits';
import NotificationBell from '../../components/layout/NotificationBell';
import { usePolling } from '../../hooks/usePolling';
import styles from './SupervisorDashboard.module.css';
import { goTo } from '../../services/navigation';

function toast(message, type = 'success') {
  if (typeof window !== 'undefined' && typeof window.showToast === 'function') {
    window.showToast(message, type);
  }
}

function formatTaskTime(task) {
  if (!task.deadline) return 'No due date';
  const date = new Date(task.deadline).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  return task.deadlineTime ? `${date}, ${task.deadlineTime}` : date;
}

function parseInspectionTask(task) {
  const parts = (task.description || '').split(' | ');
  const find = (prefix) => {
    const p = parts.find((x) => x.startsWith(prefix));
    return p ? p.replace(prefix, '').trim() : '';
  };
  return { farmer: find('Farmer:'), farm: find('Farm:'), inspectionDate: find('Inspection Date:') };
}

function parseSeasonPlan(message = '') {
  const values = Object.fromEntries(String(message).split('\n').map((line) => {
    const separator = line.indexOf(':');
    return separator < 0 ? ['', ''] : [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
  }));
  const investment = (values['Maximum investment'] || '').replace(/[^\d.]/g, '');
  return {
    crop: values['Next-season crop'] || '',
    maxInvestment: investment,
    cropHealth: values['Crop health'] || '',
    pestObservations: values['Pest signs'] || '',
    diseaseObservations: values['Disease signs'] || '',
    landCondition: values['Land condition'] || '',
    waterCondition: values['Water condition'] || '',
    weather: values['Season weather'] || '',
    plan: values['Future plan'] || '',
  };
}

export default function SupervisorDashboard({ onNavigate }) {
  const supervisorIdRef = useRef(Number(getSession().userId));
  const supervisorId = supervisorIdRef.current;
  const cropPlanningDispatch = useCropPlanningPage((dispatch) => dispatch(fetchPlans()));
  const { plans: cropPlanList } = useSelector(selectCropPlanning);
  const cropPlanRequests = cropPlanList.items.filter((plan) => ['pending_supervisor', 'revision_requested'].includes(plan.status));

  const [overview, setOverview] = useState(null);
  const [overviewState, setOverviewState] = useState('loading'); // loading | ready | error
  const [farmerDetailsData, setFarmerDetailsData] = useState(null);
  const [farmerDetailsState, setFarmerDetailsState] = useState('idle');
  const [showFarmerDetails, setShowFarmerDetails] = useState(false);
  const [tasks, setTasks] = useState([]);
  const [tasksState, setTasksState] = useState('loading');
  const [cropRequests, setCropRequests] = useState([]);
  const [cropsState, setCropsState] = useState('loading');
  const [plans, setPlans] = useState([]);
  const [plansState, setPlansState] = useState('loading');
  const [supervisions, setSupervisions] = useState([]);
  const [supervisionsState, setSupervisionsState] = useState('loading');
  const [conversations, setConversations] = useState(null);
  const [conversationsState, setConversationsState] = useState('loading');
  const [inspectionRequests, setInspectionRequests] = useState(null);
  const [inspectionReqState, setInspectionReqState] = useState('loading');
  const [reportNotifications, setReportNotifications] = useState([]);
  const [activeReportRequest, setActiveReportRequest] = useState(null);
  const [editingReportId, setEditingReportId] = useState(null);
  const [reportEditorLoading, setReportEditorLoading] = useState(false);
  const [reportSaving, setReportSaving] = useState(false);
  const [seasonPlan, setSeasonPlan] = useState({ crop: '', maxInvestment: '', cropHealth: '', pestObservations: '', diseaseObservations: '', landCondition: '', waterCondition: '', weather: '', plan: '' });

  const [expanded, setExpanded] = useState(false);
  const [headerChatOpen, setHeaderChatOpen] = useState(false);
  const [dashChatOpen, setDashChatOpen] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [inspectTaskId, setInspectTaskId] = useState(null);

  const [addForm, setAddForm] = useState({ title: '', type: '', priority: 'medium', date: '', time: '' });
  const [inspectForm, setInspectForm] = useState({ farmerId: '', subject: '', message: '' });
  const [respondForm, setRespondForm] = useState({ id: null, action: 'accepted', reason: '' });
  // Decline flow for inspection requests: in-app modal, never window.prompt.
  const [declineRequest, setDeclineRequest] = useState({ id: null, reason: '' });
  const [respondingRequestId, setRespondingRequestId] = useState(null);

  const headerDropdownRef = useRef(null);
  const dashChatWrapperRef = useRef(null);

  const loadOverview = useCallback(async () => {
    try {
      invalidateCacheFor('/users/farmers/overview');
      const data = await api.getFarmersOverview(supervisorId);
      setOverview(data);
      setOverviewState('ready');
    } catch (error) {
      console.error('Failed to load overview:', error);
      setOverviewState('error');
    }
  }, [supervisorId]);

  const loadFarmerDetails = useCallback(async () => {
    setFarmerDetailsState('loading');
    try {
      invalidateCacheFor('/crops');
      const [farmerUsers, crops, inspections] = await Promise.all([
        api.getFarmersBySupervisor(supervisorId),
        api.getCrops(),
        api.getInspections(),
      ]);
      setFarmerDetailsData({
        farmers: Array.isArray(farmerUsers) ? farmerUsers : [],
        crops: Array.isArray(crops) ? crops : [],
        inspections: Array.isArray(inspections) ? inspections : [],
      });
      setFarmerDetailsState('ready');
    } catch (error) {
      console.error('Failed to load supervised farmer details:', error);
      setFarmerDetailsState('error');
    }
  }, [supervisorId]);

  const loadTasks = useCallback(async () => {
    try {
      const allTasks = await api.getTasks();
      setTasks((allTasks || []).filter((t) => t.createdBy === supervisorId && t.status !== 'completed'));
      setTasksState('ready');
    } catch (error) {
      console.error('Failed to load tasks:', error);
      setTasksState('error');
    }
  }, [supervisorId]);

  const loadCropTimelineRequests = useCallback(async () => {
    try {
      invalidateCacheFor('/crops');
      const crops = await api.getCrops();
      setCropRequests((crops || []).filter((c) => c.timelineStatus !== 'confirmed'));
      setCropsState('ready');
    } catch (error) {
      console.error('Failed to load crop timeline requests:', error);
      setCropRequests([]);
      setCropsState('ready');
    }
  }, []);

  const loadPlans = useCallback(async () => {
    try {
      const data = await api.getSupervisorPlans(supervisorId);
      setPlans(data || []);
      setPlansState('ready');
    } catch (error) {
      console.error('Failed to load plans:', error);
      setPlansState('error');
    }
  }, [supervisorId]);

  const loadConversations = useCallback(async () => {
    try {
      const data = await api.getSupervisorConversations(supervisorId);
      setConversations(data || []);
      setConversationsState('ready');
    } catch (error) {
      console.error('Failed to load conversations:', error);
      setConversationsState('error');
    }
  }, [supervisorId]);

  const loadSupervisions = useCallback(async () => {
    try {
      invalidateCacheFor('/supervisions/incoming');
      const res = await api.getMySupervisorSupervisions();
      const raw = Array.isArray(res) ? res : res?.supervisions || [];
      setSupervisions(raw);
      setSupervisionsState('ready');
    } catch (error) {
      console.error('Failed to load supervisions:', error);
      setSupervisionsState('error');
    }
    await loadConversations();
  }, [loadConversations]);

  const loadInspectionRequests = useCallback(async () => {
    try {
      invalidateCacheFor('/inspections/requests');
      const requests = await api.getInspectionRequests();
      setInspectionRequests(requests || []);
      setInspectionReqState('ready');
    } catch (error) {
      console.error('Failed to load inspection requests:', error);
      setInspectionReqState('error');
    }
  }, []);

  const loadReportNotifications = useCallback(async () => {
    try {
      const notifications = await api.fetchNotifications();
      setReportNotifications((notifications || []).filter((item) => item.type === 'report_request'));
    } catch (error) {
      console.error('Failed to load report requests:', error);
    }
  }, []);

  // Initial load + sockets + pageshow (mirrors DOMContentLoaded block)
  useEffect(() => {
    loadOverview();
    loadTasks();
    loadCropTimelineRequests();
    loadPlans();
    loadSupervisions();
    loadInspectionRequests();
    loadReportNotifications();

    registerSocket('Supervisor', supervisorId);

    const subs = [
      ['users:change', () => loadOverview()],
      ['tasks:change', () => { loadOverview(); loadTasks(); }],
      ['issues:change', () => loadOverview()],
      ['inspections:change', () => { loadOverview(); loadInspectionRequests(); }],
      ['supervisions:change', () => { loadSupervisions(); loadPlans(); loadOverview(); loadCropTimelineRequests(); }],
      ['crops:change', () => { loadOverview(); loadCropTimelineRequests(); }],
      ['messages:change', () => {}],
      ['inspectionRequests:change', () => loadInspectionRequests()],
      ['notifications:change', () => loadReportNotifications()],
    ];
    subs.forEach(([event, cb]) => on(event, cb));

    const onPageshow = (event) => {
      if (event.persisted) {
        loadOverview();
        loadTasks();
      }
    };
    window.addEventListener('pageshow', onPageshow);
    return () => {
      subs.forEach(([event, cb]) => off(event, cb));
      window.removeEventListener('pageshow', onPageshow);
    };
  }, [loadOverview, loadTasks, loadCropTimelineRequests, loadPlans, loadSupervisions, loadInspectionRequests, loadReportNotifications, supervisorId]);

  // 30s refresh of overview + tasks
  usePolling(() => {
    loadOverview();
    loadTasks();
    loadReportNotifications();
  }, 30000);

  // Escape closes modals + dropdowns
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setShowAddModal(false);
        setInspectTaskId(null);
        setRespondForm((f) => ({ ...f, id: null }));
        setDeclineRequest({ id: null, reason: '' });
        setShowLogoutModal(false);
        setHeaderChatOpen(false);
        setDashChatOpen(false);
        document.body.style.overflow = '';
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Outside-click close for header chat dropdown
  useEffect(() => {
    if (!headerChatOpen) return undefined;
    const close = (e) => {
      if (headerDropdownRef.current && !headerDropdownRef.current.contains(e.target)) {
        setHeaderChatOpen(false);
      }
    };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [headerChatOpen]);

  // Outside-click close for dashboard chat dropdown
  useEffect(() => {
    if (!dashChatOpen) return undefined;
    const close = (e) => {
      if (dashChatWrapperRef.current && !dashChatWrapperRef.current.contains(e.target)) {
        setDashChatOpen(false);
      }
    };
    const t = setTimeout(() => document.addEventListener('click', close), 0);
    return () => {
      clearTimeout(t);
      document.removeEventListener('click', close);
    };
  }, [dashChatOpen]);

  async function completeTask(taskId) {
    try {
      await api.updateTaskStatus(taskId, 'completed');
      toast('Task marked as complete');
      await loadTasks();
    } catch (error) {
      console.error('Failed to complete task:', error);
      toast('Failed to update task', 'error');
    }
  }

  async function submitAddTask(e) {
    e.preventDefault();
    try {
      await api.createTask({
        title: addForm.title,
        description: addForm.type,
        priority: addForm.priority,
        deadline: addForm.date,
        deadlineTime: addForm.time,
        status: 'pending',
      });
      toast('Task created successfully!');
      setShowAddModal(false);
      document.body.style.overflow = '';
      setAddForm({ title: '', type: '', priority: 'medium', date: '', time: '' });
      await loadTasks();
    } catch (error) {
      console.error('Failed to create task:', error);
      toast('Failed to create task', 'error');
    }
  }

  // SECOND openInspectModal behavior wins: populate from overviewData, preselect task farmer
  function openInspectModal(taskId) {
    const task = tasks.find((t) => t.id === taskId);
    if (!task) {
      toast('Task not found', 'error');
      return;
    }
    const taskFarmerId = task.farmerId || task.createdFor;
    setInspectForm({ farmerId: taskFarmerId ? String(taskFarmerId) : '', subject: '', message: '' });
    setInspectTaskId(taskId);
    document.body.style.overflow = 'hidden';
  }

  async function submitInspectForm(e) {
    e.preventDefault();
    const farmerId = inspectForm.farmerId;
    const subject = (inspectForm.subject || '').trim();
    const message = (inspectForm.message || '').trim();
    if (!farmerId || !subject || !message) {
      toast('Please fill in all fields', 'error');
      return;
    }
    try {
      await api.createSuggestion({
        farmerId: parseInt(farmerId, 10),
        supervisorId,
        subject,
        message,
        status: 'pending',
      });
      toast('Suggestion sent to farmer!');
      setInspectTaskId(null);
      document.body.style.overflow = '';
      setInspectForm({ farmerId: '', subject: '', message: '' });
    } catch (error) {
      console.error('Failed to send suggestion:', error);
      toast('Failed to send suggestion', 'error');
    }
  }

  function openRespondModal(requestId, defaultAction = 'accepted') {
    const req = supervisions.find((s) => s.id === requestId);
    if (!req) return;
    setRespondForm({ id: requestId, action: defaultAction, reason: '' });
    document.body.style.overflow = 'hidden';
  }

  async function submitRespondForm(e) {
    e.preventDefault();
    try {
      await api.respondSupervisionRequest(respondForm.id, {
        status: respondForm.action,
        rejectionReason: respondForm.action === 'rejected' ? respondForm.reason.trim() : undefined,
      });
      toast(`Supervision request ${respondForm.action === 'accepted' ? 'approved and assigned' : 'declined'} successfully!`, 'success');
      setRespondForm({ id: null, action: 'accepted', reason: '' });
      document.body.style.overflow = '';
      await loadSupervisions();
      await loadPlans();
      await loadOverview();
    } catch (error) {
      console.error('Failed to respond to supervision request:', error);
      toast(error.message || 'Failed to submit response', 'error');
    }
  }

  async function handleInspectionRequest(requestId, status, responseNote) {
    if (respondingRequestId !== null) return;
    setRespondingRequestId(requestId);
    try {
      await api.respondToInspectionRequest(requestId, {
        status,
        ...(status === 'rejected' && responseNote ? { responseNote } : {}),
      });
      toast(status === 'accepted' ? 'Inspection request accepted!' : 'Inspection request declined.');
      closeDeclineModal();
      // Reload both feeds so the new To-Do (accept) shows without a refresh.
      await Promise.all([loadInspectionRequests(), loadTasks()]);
    } catch (error) {
      console.error('Failed to respond to inspection request:', error);
      // 403/409/404 mean the request moved on server-side: close the modal and
      // show the backend message instead of retrying a stale decision.
      const stale = [403, 404, 409].includes(Number(error?.status));
      toast(error?.message || 'Failed to respond to the inspection request', 'error');
      if (stale) closeDeclineModal();
      await Promise.all([loadInspectionRequests(), loadTasks()]);
    } finally {
      setRespondingRequestId(null);
    }
  }

  function openDeclineModal(requestId) {
    setDeclineRequest({ id: requestId, reason: '' });
    document.body.style.overflow = 'hidden';
  }

  function closeDeclineModal() {
    setDeclineRequest({ id: null, reason: '' });
    document.body.style.overflow = '';
  }

  async function submitDecline(e) {
    e.preventDefault();
    const reason = (declineRequest.reason || '').trim();
    if (!reason || declineRequest.id === null) return;
    await handleInspectionRequest(declineRequest.id, 'rejected', reason);
  }

  /** farmerId for an inspection task: linked request first, then the task text. */
  function resolveFarmerIdForTask(task) {
    const requestId = Number(task.inspectionRequestId);
    const match = (inspectionRequests || []).find((req) => Number(req.id) === requestId);
    if (match?.farmerId) return match.farmerId;
    const { farmer } = parseInspectionTask(task);
    const name = String(farmer || '').trim().toLowerCase();
    if (!name) return null;
    const farm = farmers.find(
      (item) => String(item.ownerName || '').trim().toLowerCase() === name
        || String(item.name || '').trim().toLowerCase() === name,
    );
    return farm?.id || null;
  }

  function conductInspection(task) {
    if (typeof onNavigate !== 'function') return;
    onNavigate('inspect-supervisor', {
      farm: resolveFarmerIdForTask(task) || undefined,
      request: task.inspectionRequestId,
      task: task.id,
    });
  }

  async function openSeasonReportEditor(notification) {
    setActiveReportRequest(notification);
    setEditingReportId(null);
    setReportEditorLoading(true);
    setSeasonPlan({ crop: '', maxInvestment: '', cropHealth: '', pestObservations: '', diseaseObservations: '', landCondition: '', waterCondition: '', weather: '', plan: '' });
    try {
      const suggestions = await api.getSuggestionsBySupervisor(supervisorId);
      const existing = (suggestions || [])
        .filter((item) => Number(item.farmerId) === Number(notification.farmerId)
          && item.subject === 'Supervisor crop report and next-season plan')
        .sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt))[0];
      if (existing) {
        setEditingReportId(existing.id);
        setSeasonPlan(parseSeasonPlan(existing.message));
      }
    } catch (error) {
      console.error('Could not load the existing crop report:', error);
      toast('Could not load the existing report for editing.', 'error');
    } finally {
      setReportEditorLoading(false);
    }
  }

  async function submitSeasonPlan(event) {
    event.preventDefault();
    if (!activeReportRequest?.farmerId) return;
    setReportSaving(true);
    const message = [
      `Next-season crop: ${seasonPlan.crop}`,
      `Maximum investment: ₹${Number(seasonPlan.maxInvestment).toLocaleString('en-IN')}`,
      `Crop health: ${seasonPlan.cropHealth}`,
      `Pest signs: ${seasonPlan.pestObservations}`,
      `Disease signs: ${seasonPlan.diseaseObservations}`,
      `Land condition: ${seasonPlan.landCondition}`,
      `Water condition: ${seasonPlan.waterCondition}`,
      `Season weather: ${seasonPlan.weather}`,
      `Future plan: ${seasonPlan.plan}`,
    ].join('\n');
    try {
      if (editingReportId) {
        await api.updateSuggestion(editingReportId, { message, subject: 'Supervisor crop report and next-season plan', status: 'pending' });
      } else {
        await api.createSuggestion({
          farmerId: Number(activeReportRequest.farmerId),
          subject: 'Supervisor crop report and next-season plan',
          message,
        });
      }
      toast(editingReportId ? 'Crop report updated.' : 'Crop report and season plan sent to farmer.');
      setActiveReportRequest(null);
      setEditingReportId(null);
      setSeasonPlan({ crop: '', maxInvestment: '', cropHealth: '', pestObservations: '', diseaseObservations: '', landCondition: '', waterCondition: '', weather: '', plan: '' });
    } catch (error) {
      console.error('Failed to save the season plan:', error);
      toast('Could not save the crop report.', 'error');
    } finally {
      setReportSaving(false);
    }
  }

  function openChatWithFarmer(farmerId, farmerName, planTitle) {
    const chatParams = { peerId: farmerId, peerName: farmerName, planTitle };
    if (typeof onNavigate === 'function') onNavigate('chat-with-supervisor', chatParams);
    else goTo(`/supervisor/chat?${new URLSearchParams(chatParams).toString()}`);
  }

  function openFarmerDetails(farmerId) {
    if (typeof onNavigate === 'function') onNavigate('farmer-details', { id: farmerId });
    else goTo(`/supervisor/farmer-details?id=${encodeURIComponent(farmerId)}`);
  }

  function performLogout() {
    clearSession();
    window.location.href = LANDING_URL;
  }

  const farmers = overview?.farmers || [];
  const farmerDetailsById = new Map(
    (farmerDetailsData?.farmers || []).map((farmer) => [Number(farmer.id), farmer]),
  );
  const farmerCropsById = new Map();
  (farmerDetailsData?.crops || []).forEach((crop) => {
    const farmerId = Number(crop.createdBy);
    if (!farmerCropsById.has(farmerId)) farmerCropsById.set(farmerId, []);
    farmerCropsById.get(farmerId).push(crop);
  });
  const farmerInspectionsById = new Map();
  (farmerDetailsData?.inspections || []).forEach((inspection) => {
    const farmerId = Number(inspection.farmerId ?? inspection.farmId);
    if (!Number.isFinite(farmerId)) return;
    if (!farmerInspectionsById.has(farmerId)) farmerInspectionsById.set(farmerId, []);
    farmerInspectionsById.get(farmerId).push(inspection);
  });
  const detailedFarmers = farmers.map((farmer) => ({
    summary: farmer,
    profile: farmerDetailsById.get(Number(farmer.id)) || {},
    crops: farmerCropsById.get(Number(farmer.id)) || [],
    inspections: farmerInspectionsById.get(Number(farmer.id)) || [],
  }));
  const pendingSupervisions = supervisions.filter((s) => s.status === 'pending');
  const pendingInspectionReqs = (inspectionRequests || []).filter((r) => r.status === 'pending');

  const completedMonth = overview?.completedThisMonth ?? 0;
  const pendingSidebar = overview?.pendingInspections ?? 0;
  const scheduledSidebar = overview?.scheduledInspections ?? 0;
  const progressTotal = completedMonth + pendingSidebar + scheduledSidebar;
  const pct = (n) => (progressTotal > 0 ? `${(n / progressTotal) * 100}%` : '0%');

  const respondReq = supervisions.find((s) => s.id === respondForm.id);

  return (
    <div className={styles['dashboard-wrapper']}>
      <header className={styles['main-header']}>
        <div className={styles['header-left']}>
          <div className={styles.logo}>
            <svg width="40" height="40" viewBox="0 0 56 56" fill="none">
              <rect width="56" height="56" rx="10" fill="#EDE9FE" />
              <path d="M28 12L12 22l16 10 16-10-16-10zM12 34l16 10 16-10M12 28l16 10 16-10" stroke="#7C3AED" strokeWidth="2.67" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div className={styles['header-title-group']}>
            <h1>Supervisor Dashboard</h1>
            <p>Multi-Farm Oversight System</p>
          </div>
        </div>
        <div className={styles['header-actions']}>
          <WeatherAlertsButton onClick={() => onNavigate('weather-alerts')} />
          <div className={styles['header-chat-dropdown']} ref={headerDropdownRef}>
            <button className={styles['icon-btn']} title="Chat with Farmer" onClick={() => setHeaderChatOpen((v) => !v)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </button>
            {headerChatOpen && (
              <div className={styles['chat-dropdown-menu']}>
                <div className={styles['chat-dropdown-header']}>Select a Farmer to Chat</div>
                <div className={styles['chat-dropdown-list']}>
                  {overviewState === 'loading' && <div className={styles.loading}>Loading farmers...</div>}
                  {overviewState !== 'loading' && farmers.length === 0 && (
                    <div className={styles['chat-dropdown-empty']}>No farmers assigned yet.</div>
                  )}
                  {farmers.map((farm) => {
                    const name = farm.ownerName || 'Unknown Farmer';
                    return (
                      <div
                        key={farm.id}
                        className={styles['chat-dropdown-item']}
                        onClick={() => { setHeaderChatOpen(false); openChatWithFarmer(farm.id, name, farm.name || 'Farm'); }}
                      >
                        <div className={styles['farmer-avatar']}>{name.charAt(0).toUpperCase()}</div>
                        <div className={styles['farmer-info']}>
                          <div className={styles['farmer-name']}>{name}</div>
                          <div className={styles['farmer-farm']}>{farm.name || 'Farm'}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <button
            className={`${styles['icon-btn']} ${styles['help-support-btn']}`}
            title="Help & Support"
            aria-label="Help & Support"
            onClick={() => onNavigate('support')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="9" />
              <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4" />
              <line x1="12" y1="17" x2="12.01" y2="17" />
            </svg>
            Help &amp; Support
          </button>
          <button className={styles['icon-btn']} title="Settings" onClick={() => onNavigate('supervisor-settings')}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
            </svg>
          </button>
          <NotificationBell />
          <button className={styles['icon-btn']} title="Logout" onClick={() => { setShowLogoutModal(true); document.body.style.overflow = 'hidden'; }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
          </button>
        </div>
      </header>

      <main className={styles['main-content']}>
        <div className={styles['stats-row']}>
          <div className={`${styles['stat-card']} ${styles['gradient-purple']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Total Farms</span>
              <span className={styles['stat-value']}>{overviewState === 'ready' ? overview?.totalFarmers ?? 0 : '-'}</span>
            </div>
          </div>
          <div className={`${styles['stat-card']} ${styles['gradient-purple']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Active Farms</span>
              <span className={styles['stat-value']}>{overviewState === 'ready' ? overview?.activeCrops ?? 0 : '-'}</span>
            </div>
          </div>
          <div className={`${styles['stat-card']} ${styles['gradient-purple']}`}>
            <div className={styles['stat-icon']}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 6v6l4 2" />
              </svg>
            </div>
            <div className={styles['stat-content']}>
              <span className={styles['stat-label']}>Pending Inspections</span>
              <span className={styles['stat-value']}>{overviewState === 'ready' ? overview?.pendingInspections ?? 0 : '-'}</span>
            </div>
          </div>
        </div>

        <div className={styles['cards-row']}>
          <div className={`${styles.card} ${styles['farms-card']}`}>
            <div className={styles['card-header']}>
              <h3 className={styles['card-title']}>Farmers</h3>
              <button
                className={`${styles['view-all-btn']}${expanded ? ` ${styles.expanded}` : ''}`}
                onClick={() => setExpanded((v) => !v)}
              >
                {expanded ? 'Show Less' : 'View All'}
              </button>
            </div>
            <div className={`${styles['farms-list']}${expanded ? ` ${styles.expanded}` : ''}`}>
              {overviewState === 'loading' && <div className={styles.loading}>Loading farms...</div>}
              {overviewState === 'error' && <div className={styles['no-data']}>Unable to load farms. Please try again later.</div>}
              {overviewState === 'ready' && farmers.length === 0 && <div className={styles['no-data']}>No farmers assigned yet.</div>}
              {overviewState === 'ready' && farmers.map((farm) => {
                const needsInspection = farm.status === 'needs-inspection' || !farm.lastInspection;
                return (
                  <div key={farm.id} className={`${styles['farm-item']}${needsInspection ? ` ${styles.urgent}` : ''}`} data-farm-id={farm.id}>
                    <div className={styles['farm-icon']}>
                      <svg width="32" height="32" viewBox="0 0 48 48" fill="none">
                        <rect width="48" height="48" rx="10" fill={needsInspection ? '#FFEDD5' : '#EDE9FE'} />
                        <path d="M24 12L12 20l12 8 12-8-12-8zM12 28l12 8 12-8M12 24l12 8 12-8" stroke={needsInspection ? '#EA580C' : '#7C3AED'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    </div>
                    <div className={styles['farm-details']}>
                      <div className={styles['farm-info-row']}>
                        <span className={styles['farm-name']}>{farm.ownerName || farm.name || 'Unknown Farmer'}</span>
                        <span className={`${styles['status-badge']} ${styles[needsInspection ? 'needs-inspection' : 'active']}`}>
                          {needsInspection ? 'Needs Inspection' : 'Active'}
                        </span>
                      </div>
                      <span className={styles['farm-owner']}>{farm.ownerEmail || 'Email not provided'} · {farm.ownerPhone || 'Phone not provided'}</span>
                      <div className={styles['farm-meta']}>
                        <span className={styles['meta-item']}>{farm.cropsCount || 0} crops · {farm.tasksCount || 0} tasks</span>
                        <span className={`${styles['meta-item']}${needsInspection ? ` ${styles['urgent-date']}` : ''}`}>
                          Last Insp: {farm.lastInspection || 'N/A'}
                        </span>
                      </div>
                    </div>
                    <button className={styles['inspect-btn']} onClick={() => openFarmerDetails(farm.id)}>
                      View Details
                    </button>
                    <button className={styles['inspect-btn']} onClick={() => onNavigate('inspect-supervisor', { farm: farm.id })}>
                      Inspect
                    </button>
                  </div>
                );
              })}
            </div>
            <div className={styles['farmer-details-toggle']}>
              <button
                type="button"
                className={styles['view-all-btn']}
                onClick={() => {
                  if (showFarmerDetails) {
                    setShowFarmerDetails(false);
                  } else {
                    setShowFarmerDetails(true);
                    if (farmerDetailsState !== 'ready') loadFarmerDetails();
                  }
                }}
              >
                {showFarmerDetails ? 'Hide Farmer Details' : 'View Full Farmer Details'}
              </button>
            </div>
            {showFarmerDetails && (
              <div className={styles['farmer-details-panel']}>
                {farmerDetailsState === 'loading' && (
                  <div className={styles.loading}>Loading complete farmer information...</div>
                )}
                {farmerDetailsState === 'error' && (
                  <div className={styles['no-data']} role="alert">
                    Unable to load farmer details.
                    <button type="button" className={styles['view-all-btn']} onClick={loadFarmerDetails}>Retry</button>
                  </div>
                )}
                {farmerDetailsState === 'ready' && detailedFarmers.map(({ summary, profile, crops: farmerCrops, inspections: farmerInspections }) => {
                  const farmerProfile = profile.farmerProfile || {};
                  const land = farmerProfile.landDetails || farmerProfile.farmDetails || {};
                  const location = farmerProfile.location || {};
                  const locationText = [
                    location.villageTown,
                    location.district,
                    location.state,
                  ].filter(Boolean).join(', ') || profile.location || 'Not provided';
                  const name = profile.name || summary.ownerName || `Farmer #${summary.id}`;
                  const totalCropArea = farmerCrops.reduce((sum, crop) => sum + Number(crop.area || 0), 0);
                  const totalCropBudget = farmerCrops.reduce((sum, crop) => sum + Number(crop.estimatedBudget || 0), 0);
                  const latestInspection = [...farmerInspections]
                    .sort((a, b) => String(b.inspectionDate || b.createdAt || '').localeCompare(String(a.inspectionDate || a.createdAt || '')))[0];
                  return (
                    <article key={summary.id} className={styles['farmer-detail-card']}>
                      <div className={styles['farmer-detail-header']}>
                        <div>
                          <h4>{name}</h4>
                          <span>Farmer ID #{summary.id} · {locationText}</span>
                        </div>
                        <button type="button" className={styles['inspect-btn']} onClick={() => openFarmerDetails(summary.id)}>
                          Open Full Profile
                        </button>
                      </div>
                      <div className={styles['farmer-detail-grid']}>
                        <div><strong>Email</strong><span>{profile.email || summary.ownerEmail || 'Not provided'}</span></div>
                        <div><strong>Phone</strong><span>{profile.phone || summary.ownerPhone || 'Not provided'}</span></div>
                        <div><strong>Farmer Type</strong><span>{farmerProfile.farmerType || land.ownershipType || 'Standard Farmer'}</span></div>
                        <div><strong>Total Farm Area</strong><span>{formatArea(farmerProfile.farmArea ?? land.totalAcreage ?? land.area ?? profile.totalAcreage ?? (totalCropArea || null), farmerProfile.farmAreaUnit)}</span></div>
                        <div><strong>Land / Soil Condition</strong><span>{land.soilType || farmerProfile.soilType || 'Not recorded'}</span></div>
                        <div><strong>Water / Irrigation</strong><span>{farmerProfile.irrigationSource || land.irrigationSource || land.irrigationType || 'Not recorded'}</span></div>
                        <div><strong>Total Crop Budget</strong><span>₹{totalCropBudget.toLocaleString('en-IN')}</span></div>
                        <div><strong>Last Inspection</strong><span>{summary.lastInspection || 'Not recorded'}</span></div>
                      </div>
                      {latestInspection && (
                        <div className={styles['farmer-crop-details']}>
                          <strong>Latest Farm Conditions ({latestInspection.inspectionDate || 'Date not recorded'})</strong>
                          <span>Weather: {latestInspection.weather || 'Not recorded'}</span>
                          <span>Observations: {latestInspection.observations || 'Not recorded'}</span>
                          <span>Recommendations: {latestInspection.recommendations || 'Not recorded'}</span>
                          <span>Inspection score: {latestInspection.score ?? 'Not recorded'} · Status: {latestInspection.status || 'Not recorded'}</span>
                        </div>
                      )}
                      <div className={styles['farmer-crop-details']}>
                        <strong>Crops ({farmerCrops.length})</strong>
                        {farmerCrops.length === 0 ? (
                          <span>No crop records.</span>
                        ) : farmerCrops.map((crop) => (
                          <div key={crop.id} className={styles['farmer-crop-item']}>
                            <span>
                              {crop.name || crop.cropName || 'Crop'}{crop.variety ? ` · ${crop.variety}` : ''}
                              {crop.field || crop.fieldLocation ? ` · ${crop.field || crop.fieldLocation}` : ''}
                            </span>
                            <span>
                              {crop.season || 'Season not set'} · {crop.area ?? 0} acres · {crop.status || 'Status unavailable'}
                            </span>
                            <span>
                              Sowing: {crop.sowingDate || crop.plantingDate || 'Not recorded'} · Harvest: {crop.harvestDate || 'Not recorded'} · Health: {crop.health ?? 'Not recorded'}
                            </span>
                            <span>
                              Soil: {crop.soilType || farmerProfile.soilType || 'Not recorded'} · Irrigation: {crop.irrigationType || farmerProfile.irrigationSource || 'Not recorded'}
                            </span>
                            <span>
                              Estimated crop budget: ₹{Number(crop.estimatedBudget || 0).toLocaleString('en-IN')} · Expected yield: {crop.expectedYield ?? 'Not recorded'}
                            </span>
                            {crop.notes && <span>Notes: {crop.notes}</span>}
                            {Array.isArray(crop.timeline) && crop.timeline.length > 0 && (
                              <ul>
                                {crop.timeline.map((activity, index) => (
                                  <li key={`${crop.id}-activity-${index}`}>
                                    {activity.title || 'Activity'}{activity.date ? ` — ${activity.date}` : ''}
                                    {activity.status ? ` (${activity.status})` : ''}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        ))}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <div className={styles['sidebar-card']}>
            <div className={styles['todo-section']}>
              <div className={styles['section-header']}>
                <div>
                  <h3 className={styles['section-title']}>To-Do List</h3>
                  <p className={styles['section-subtitle']}>Visits & Follow-ups</p>
                </div>
                <button className={styles['add-btn']} title="Add Task" onClick={() => setShowAddModal(true)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                </button>
              </div>
              <div className={styles['todo-list']}>
                {tasksState === 'loading' && <div className={styles.loading}>Loading tasks...</div>}
                {tasksState === 'error' && <div className={styles['no-data']}>Failed to load tasks</div>}
                {tasksState === 'ready' && tasks.length === 0 && <div className={styles['no-data']}>No pending tasks</div>}
                {tasksState === 'ready' && tasks.map((task) => {
                  const isInspectionTask = task.title === 'Farm Inspection';
                  const itemClass = isInspectionTask ? 'inspection' : ((task.description || '').toLowerCase() || 'followup');
                  if (isInspectionTask) {
                    const { farmer, farm, inspectionDate } = parseInspectionTask(task);
                    return (
                      <div key={task.id} className={`${styles['todo-item']} ${styles[itemClass] || ''}`}>
                        <div className={styles['todo-content']}>
                          <h4>{task.title || 'Task'}</h4>
                          <span className={styles['todo-time']}>{formatTaskTime(task)}</span>
                        </div>
                        <div className={styles['inspection-task-details']}>
                          {farmer && <div className={styles['inspection-detail']}><strong>Farmer:</strong> {farmer}</div>}
                          {farm && <div className={styles['inspection-detail']}><strong>Farm:</strong> {farm}</div>}
                          {inspectionDate && <div className={styles['inspection-detail']}><strong>Date:</strong> {inspectionDate}</div>}
                          <div className={styles['inspection-detail']}><strong>Status:</strong> <span className={styles['todo-tag']}>Upcoming</span></div>
                          <div className={styles['inspection-detail']}><strong>Action:</strong> Go to the farm and conduct the inspection</div>
                        </div>
                        <div className={styles['todo-actions']} style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                          {task.inspectionRequestId ? (
                            <button
                              type="button"
                              className={styles['conduct-inspection-btn']}
                              data-testid={`conduct-inspection-${task.id}`}
                              onClick={() => conductInspection(task)}
                            >
                              Conduct Inspection
                            </button>
                          ) : null}
                          <button className={styles['complete-btn']} title="Mark as Complete" onClick={() => completeTask(task.id)}>
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    );
                  }
                  return (
                    <div key={task.id} className={`${styles['todo-item']} ${styles[itemClass] || ''}`}>
                      <div className={styles['todo-content']}>
                        <h4>{task.title || 'Task'}</h4>
                        <span className={styles['todo-time']}>{formatTaskTime(task)}</span>
                      </div>
                      <span className={styles['todo-tag']}>{task.description || 'Task'}</span>
                      <div className={styles['todo-actions']} style={{ display: 'flex', gap: 8 }}>
                        <button className={styles['inspect-btn-todo']} title="Inspect & Suggest" onClick={() => openInspectModal(task.id)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        </button>
                        <button className={styles['complete-btn']} title="Mark as Complete" onClick={() => completeTask(task.id)}>
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className={`${styles['todo-section']} ${styles['crop-timeline-requests-section']}`}>
              <div className={styles['section-header']}>
                <div>
                  <h3 className={styles['section-title']}>Crop Plans to Verify</h3>
                  <p className={styles['section-subtitle']}>Farmer submissions awaiting your timeline review</p>
                </div>
                <a className={styles['view-all-link']} onClick={(e) => { e.preventDefault(); onNavigate('crop-plans'); }}>Open</a>
              </div>
              <div className={styles['todo-list']}>
                {(cropPlanList.status === 'idle' || cropPlanList.status === 'loading') && (
                  <div className={styles.loading}>Loading crop plan requests...</div>
                )}
                {cropPlanList.status === 'error' && (
                  <div className={styles['no-data']} role="alert">
                    {cropPlanList.error || 'Could not load crop plan requests.'}
                    <button type="button" className={styles['view-all-link']} onClick={() => cropPlanningDispatch(fetchPlans())}>
                      Try again
                    </button>
                  </div>
                )}
                {cropPlanList.status === 'ready' && cropPlanRequests.length === 0 && (
                  <div className={styles['no-data']}>No crop plans are waiting for your review.</div>
                )}
                {cropPlanList.status === 'ready' &&
                  cropPlanRequests.slice(0, 3).map((plan) => {
                    const revisionRequested = plan.status === 'revision_requested';
                    return (
                      <div key={plan.id} className={`${styles['timeline-request-item']} ${styles['timeline-request-highlight']}`}>
                        <div className={styles['todo-content']}>
                          <h4>{plan.cropName} · {plan.season}</h4>
                          <span className={styles['todo-time']}>
                            {plan.farmerName || 'Farmer'} · Sowing {formatDate(plan.sowingDate)} · {plan.area} {plan.areaUnit}
                          </span>
                        </div>
                        <span className={`${styles['todo-tag']} ${styles['badge-requested']}`}>
                          {revisionRequested ? 'Revision requested' : 'Needs review'}
                        </span>
                        <button className={`${styles['todo-action-btn']} ${styles['timeline-action-btn']}`} onClick={() => onNavigate('crop-plans')}>
                          Review
                        </button>
                      </div>
                    );
                  })}
                {cropPlanList.status === 'ready' && cropPlanRequests.length > 3 && (
                  <button type="button" className={styles['view-all-link']} onClick={() => onNavigate('crop-plans')}>
                    View all {cropPlanRequests.length} requests
                  </button>
                )}
              </div>
            </div>

            <div className={`${styles['todo-section']} ${styles['crop-timeline-requests-section']}`}>
              <div className={styles['section-header']}>
                <div>
                  <h3 className={styles['section-title']}>Crop Timeline Requests</h3>
                  <p className={styles['section-subtitle']}>Farmers awaiting an assigned timeline</p>
                </div>
                <a className={styles['view-all-link']} onClick={(e) => { e.preventDefault(); onNavigate('crop-timelines'); }}>Open</a>
              </div>
              <div className={styles['todo-list']}>
                {cropsState === 'loading' && <div className={styles.loading}>Loading crop plans...</div>}
                {cropsState === 'ready' && cropRequests.length === 0 && <div className={styles['no-data']}>No pending crop timeline requests.</div>}
                {cropsState === 'ready' && cropRequests.map((crop) => {
                  const requested = crop.timelineStatus === 'requested';
                  return (
                    <div key={crop.id} className={`${styles['timeline-request-item']}${requested ? ` ${styles['timeline-request-highlight']}` : ''}`}>
                      <div className={styles['todo-content']}>
                        <h4>{crop.name || crop.cropName || 'Crop'} plan</h4>
                        <span className={styles['todo-time']}>
                          {crop.farmerName || 'Farmer'} • {crop.sowingDate || crop.plantingDate || 'No sowing date'}
                        </span>
                      </div>
                      <span className={`${styles['todo-tag']} ${styles[requested ? 'badge-requested' : 'badge-pending']}`}>
                        Timeline {requested ? 'Requested' : 'Pending'}
                      </span>
                      <button className={`${styles['todo-action-btn']} ${styles['timeline-action-btn']}`} onClick={() => onNavigate('crop-timelines')}>
                        Assign Timeline
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {showAddModal && (
              <div className={`${styles['modal-overlay']} ${styles.active}`} onClick={(e) => { if (e.target === e.currentTarget) { setShowAddModal(false); document.body.style.overflow = ''; } }}>
                <div className={styles.modal}>
                  <div className={styles['modal-header']}>
                    <h3>Add New Task</h3>
                    <button className={styles['modal-close']} onClick={() => { setShowAddModal(false); document.body.style.overflow = ''; }}>&times;</button>
                  </div>
                  <form onSubmit={submitAddTask}>
                    <div className={styles['form-group']}>
                      <label htmlFor="taskTitle">Task Title</label>
                      <input type="text" id="taskTitle" required placeholder="e.g., Visit Green Valley Farm" value={addForm.title} onChange={(e) => setAddForm((f) => ({ ...f, title: e.target.value }))} />
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="taskType">Task Type</label>
                      <select id="taskType" required value={addForm.type} onChange={(e) => setAddForm((f) => ({ ...f, type: e.target.value }))}>
                        <option value="">Select type</option>
                        <option value="inspection">Inspection</option>
                        <option value="follow-up">Follow-up</option>
                        <option value="report">Report</option>
                      </select>
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="taskPriority">Priority</label>
                      <select id="taskPriority" required value={addForm.priority} onChange={(e) => setAddForm((f) => ({ ...f, priority: e.target.value }))}>
                        <option value="low">Low</option>
                        <option value="medium">Medium</option>
                        <option value="high">High</option>
                      </select>
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="taskDate">Due Date</label>
                      <input type="date" id="taskDate" required {...taskDeadlineLimits()} value={addForm.date} onChange={(e) => setAddForm((f) => ({ ...f, date: e.target.value }))} />
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="taskTime">Due Time (optional)</label>
                      <input type="time" id="taskTime" value={addForm.time} onChange={(e) => setAddForm((f) => ({ ...f, time: e.target.value }))} />
                    </div>
                    <button type="submit" className={styles['modal-submit-btn']}>Add Task</button>
                  </form>
                </div>
              </div>
            )}

            {inspectTaskId !== null && (
              <div className={`${styles['modal-overlay']} ${styles.active}`} onClick={(e) => { if (e.target === e.currentTarget) { setInspectTaskId(null); document.body.style.overflow = ''; } }}>
                <div className={styles.modal}>
                  <div className={styles['modal-header']}>
                    <h3>Inspection Details & Suggestions</h3>
                    <button className={styles['modal-close']} onClick={() => { setInspectTaskId(null); document.body.style.overflow = ''; }}>&times;</button>
                  </div>
                  <form onSubmit={submitInspectForm}>
                    <div className={styles['form-group']}>
                      <label htmlFor="suggestionFarmer">Select Farmer</label>
                      <select id="suggestionFarmer" required value={inspectForm.farmerId} onChange={(e) => setInspectForm((f) => ({ ...f, farmerId: e.target.value }))}>
                        <option value="">Select a farmer</option>
                        {farmers.map((farm) => (
                          <option key={farm.id} value={farm.id}>
                            {farm.ownerName ? `${farm.ownerName} - ${farm.name}` : farm.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="suggestionSubject">Subject</label>
                      <input type="text" id="suggestionSubject" required placeholder="e.g., Irrigation Improvement" value={inspectForm.subject} onChange={(e) => setInspectForm((f) => ({ ...f, subject: e.target.value }))} />
                    </div>
                    <div className={styles['form-group']}>
                      <label htmlFor="suggestionMessage">Suggestions/Notes</label>
                      <textarea id="suggestionMessage" required placeholder="Enter details about the inspection and suggestions for the farmer..." rows="4" style={{ width: '100%', padding: '10px 12px', border: '1px solid #E2E8F0', borderRadius: 8, fontSize: 14, color: '#0F172A', background: '#F8FAFC', resize: 'vertical' }} value={inspectForm.message} onChange={(e) => setInspectForm((f) => ({ ...f, message: e.target.value }))} />
                    </div>
                    <button type="submit" className={styles['modal-submit-btn']}>Send Suggestions</button>
                  </form>
                </div>
              </div>
            )}

            <div className={styles['stats-section']}>
              <h3 className={styles['section-title']}>Inspection Stats</h3>
              <div className={styles['inspection-stats']}>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Completed</span>
                  <span className={`${styles['stat-count']} ${styles.completed}`}>{completedMonth}</span>
                </div>
                <div className={styles['progress-bar-container']}>
                  <div className={styles['progress-bar']} style={{ width: pct(completedMonth) }} />
                </div>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Pending</span>
                  <span className={styles['stat-count']}>{pendingSidebar}</span>
                </div>
                <div className={styles['progress-bar-container']}>
                  <div className={`${styles['progress-bar']} ${styles.pending}`} style={{ width: pct(pendingSidebar) }} />
                </div>
                <div className={styles['stat-row']}>
                  <span className={styles['stat-name']}>Scheduled</span>
                  <span className={styles['stat-count']}>{scheduledSidebar}</span>
                </div>
                <div className={styles['progress-bar-container']}>
                  <div className={`${styles['progress-bar']} ${styles.scheduled}`} style={{ width: pct(scheduledSidebar) }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className={`${styles['cards-row-50-50']} ${styles['margin-top-large']}`}>
          <div className={`${styles.card} ${styles['plans-overview-card']}`} onClick={() => onNavigate('supervisor-plans')} style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}>
            <div className={styles['card-header']} style={{ borderBottom: 'none', marginBottom: 0, paddingBottom: 0 }}>
              <div>
                <h3 className={styles['card-title']} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="3" width="20" height="14" rx="2" ry="2" />
                    <line x1="8" y1="21" x2="16" y2="21" />
                    <line x1="12" y1="17" x2="12" y2="21" />
                  </svg>
                  Service Plans & Capacity
                </h3>
                <p className={styles['card-subtitle']}>View all plans, their details, and farmer allocation per plan</p>
              </div>
              <span className={`${styles.badge} ${styles['badge-purple']}`} style={{ padding: '6px 14px', fontSize: 12, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                View Details
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M5 12h14M12 5l7 7-7 7" /></svg>
              </span>
            </div>
            <div style={{ marginTop: 16 }} onClick={(e) => e.stopPropagation()}>
              {plansState === 'loading' && <div className={styles.loading}>Loading plan summary...</div>}
              {plansState === 'error' && <div className={styles['no-data']}>Failed to load service plans.</div>}
              {plansState === 'ready' && plans.length === 0 && <div className={styles['no-data']}>No service plans configured yet.</div>}
              {plansState === 'ready' && plans.length > 0 && (
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 14 }}>
                  {plans.map((plan) => {
                    const currentFarmers = Number(plan.currentFarmers) || 0;
                    const capacity = Number(plan.capacity) || 3;
                    const isFull = Boolean(plan.isFull);
                    const availSlots = plan.availableSlots !== undefined ? plan.availableSlots : Math.max(0, capacity - currentFarmers);
                    const planPct = capacity > 0 ? Math.round((currentFarmers / capacity) * 100) : 0;
                    return (
                      <div key={plan.id} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 12, padding: 16, display: 'flex', flexDirection: 'column', gap: 8 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                          <span style={{ fontWeight: 700, fontSize: 15, color: '#0F172A' }}>{plan.title}</span>
                          <span style={{ fontWeight: 700, fontSize: 14, color: '#7C3AED' }}>₹{plan.price}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: '#64748B' }}>
                          <span>👥 {currentFarmers} / {capacity} Farmers</span>
                          <span className={`${styles.badge} ${styles[isFull ? 'badge-red' : 'badge-green']}`} style={{ fontSize: 10 }}>{isFull ? 'Full' : `${availSlots} Open`}</span>
                        </div>
                        <div style={{ height: 6, background: '#E2E8F0', borderRadius: 3, overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${planPct}%`, background: isFull ? '#EF4444' : '#7C3AED', borderRadius: 3, transition: 'width 0.3s' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className={`${styles.card} ${styles['requests-card']}`}>
            <div className={styles['card-header']}>
              <div>
                <h3 className={styles['card-title']}>Supervision Requests</h3>
                <p className={styles['card-subtitle']}>Pending requests from farmers</p>
              </div>
              <span className={`${styles.badge} ${styles['badge-purple']}`}>{pendingSupervisions.length} Pending</span>
            </div>
            <div className={styles['requests-list']}>
              {supervisionsState === 'loading' && <div className={styles.loading}>Loading requests...</div>}
              {supervisionsState === 'error' && <div className={styles['no-data']}>Failed to load requests.</div>}
              {supervisionsState === 'ready' && pendingSupervisions.length === 0 && <div className={styles['no-data']}>No pending supervision requests.</div>}
              {supervisionsState === 'ready' && pendingSupervisions.map((req) => {
                const snap = req.planSnapshot || {};
                const services = Array.isArray(snap.services) ? snap.services : (snap.services ? [snap.services] : ['General Supervision & Advisory']);
                const targetCrops = Array.isArray(snap.targetCrops) ? snap.targetCrops : (snap.targetCrops ? [snap.targetCrops] : []);
                const reqDate = req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently';
                const avatarInitial = (req.farmerName || 'F').charAt(0).toUpperCase();
                return (
                  <div key={req.id} className={styles['request-card-item']} style={{ border: '1px solid #E2E8F0', borderRadius: 12, padding: 16, marginBottom: 12, background: '#FFFFFF' }}>
                    <div className={styles['request-user-info']} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#7C3AED', color: 'white', fontWeight: 700, fontSize: 15, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          {avatarInitial}
                        </div>
                        <div>
                          <span className={styles['request-user-name']} style={{ fontWeight: 700, fontSize: 15, color: '#0F172A', display: 'block' }}>{req.farmerName}</span>
                          <span style={{ fontSize: 12, color: '#64748B' }}>📧 {req.farmerEmail || 'N/A'} • 📞 {req.farmerPhone || 'N/A'}</span>
                        </div>
                      </div>
                      <span className={`${styles.badge} ${styles['badge-purple']}`} style={{ fontSize: 11 }}>Pending Approval</span>
                    </div>
                    <div className={styles['request-plan-name']} style={{ fontSize: 14, fontWeight: 700, color: '#00A955', marginBottom: 8 }}>
                      Requested Plan: {snap.title || 'Supervision Plan'} — ₹{snap.price || 0} <span style={{ fontSize: 12, color: '#64748B', fontWeight: 400 }}>/ {snap.duration || '3 Months'}</span>
                    </div>
                    <div className={styles['request-details-box']} style={{ background: '#F8FAFC', borderRadius: 8, padding: '10px 12px', fontSize: 12.5, color: '#334155', display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 12 }}>
                      <div><strong>Requested Start Date:</strong> {req.requestedStartDate || 'Immediate'} • <strong>Submitted On:</strong> {reqDate}</div>
                      <div><strong>Billing Cycle:</strong> {req.billingCycle || 'monthly'}</div>
                      <div><strong>Calculated Price:</strong> ₹{req.calculatedPrice || snap.price || 0}/mo • <strong>Total:</strong> ₹{req.totalPrice || snap.price || 0}</div>
                      <div><strong>Included Services:</strong> {services.join(', ')}</div>
                      {targetCrops.length > 0 && <div><strong>Target Crops:</strong> {targetCrops.join(', ')}</div>}
                      {req.farmerLocation && <div><strong>Farm Location:</strong> {req.farmerLocation}</div>}
                      {req.farmerPinCode && <div><strong>PIN Code:</strong> {req.farmerPinCode}</div>}
                      {req.farmArea ? (
                        <div><strong>Land Area:</strong> {formatArea(req.farmArea, req.farmAreaUnit)}</div>
                      ) : (
                        req.farmSize && <div><strong>Farm Size:</strong> {req.farmSize}</div>
                      )}
                      {req.soilType && <div><strong>Soil:</strong> {req.soilType}</div>}
                      {req.irrigationSource && <div><strong>Irrigation:</strong> {req.irrigationSource}</div>}
                      {req.notes && <div style={{ fontStyle: 'italic', color: '#475569', marginTop: 2 }}>"Farmer Notes: {req.notes}"</div>}
                    </div>
                    <div className={styles['request-actions']} style={{ display: 'flex', gap: 10 }}>
                      <button className={styles['btn-accept']} style={{ flex: 1, padding: '8px 12px', fontSize: 13, fontWeight: 600 }} onClick={() => openRespondModal(req.id, 'accepted')}>Accept Supervision</button>
                      <button className={styles['btn-reject']} style={{ padding: '8px 14px', fontSize: 13, fontWeight: 600 }} onClick={() => openRespondModal(req.id, 'rejected')}>Decline</button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={`${styles['cards-row-4-1']} ${styles['margin-top-large']}`}>
          <div className={`${styles.card} ${styles['supervisor-chat-card']}`}>
            <div className={styles['card-header']}>
              <div>
                <h3 className={styles['card-title']}>Messages & Farmer Communications</h3>
                <p className={styles['card-subtitle']}>Chat with all actively assigned farmers under your supervision (Max 9)</p>
              </div>
              <span className={`${styles.badge} ${styles['badge-green']}`}>
                {conversationsState === 'ready' ? `${conversations.length} Active Conversations` : '0 Active Conversations'}
              </span>
            </div>
            <div className={styles['supervisor-conversations-list']}>
              {conversationsState === 'loading' && <div className={styles.loading}>Loading farmer conversations...</div>}
              {conversationsState === 'error' && <div className={styles['no-data']}>Failed to load conversations.</div>}
              {conversationsState === 'ready' && conversations.length === 0 && (
                <div className={styles['no-data']} style={{ padding: 24, textAlign: 'center' }}>
                  <p style={{ fontWeight: 600, color: '#334155', marginBottom: 4 }}>No Assigned Farmers for Chat</p>
                  <p style={{ fontSize: 13, color: '#64748B' }}>Accept pending supervision requests to assign farmers to your plans and enable direct messaging.</p>
                </div>
              )}
              {conversationsState === 'ready' && conversations.map((c) => {
                const avatarInitial = (c.farmerName || 'F').charAt(0).toUpperCase();
                const lastMsgText = c.lastMessage
                  ? `${c.lastMessage.isYou ? 'You: ' : ''}${c.lastMessage.content}`
                  : 'No messages yet. Tap to start conversation.';
                const timeText = c.lastMessage
                  ? new Date(c.lastMessage.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                  : '';
                return (
                  <div key={c.farmerId} className={styles['conversation-card-item']}>
                    <div className={styles['conv-user-details']}>
                      <div className={styles['conv-avatar']}>{avatarInitial}</div>
                      <div>
                        <div className={styles['conv-name-row']}>
                          <span className={styles['conv-farmer-name']}>{c.farmerName}</span>
                          <span className={styles['conv-plan-tag']}>{c.planTitle}</span>
                          {c.unreadCount > 0 && <span className={`${styles.badge} ${styles['badge-purple']}`} style={{ fontSize: 10 }}>{c.unreadCount} new</span>}
                        </div>
                        <p className={styles['conv-last-msg']}>{lastMsgText}</p>
                      </div>
                    </div>
                    <div className={styles['conv-actions']}>
                      {timeText && <span className={styles['conv-time']}>{timeText}</span>}
                      <button className={styles['conv-chat-btn']} onClick={() => openChatWithFarmer(c.farmerId, c.farmerName, c.planTitle)}>
                        💬 Chat
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className={`${styles.card} ${styles['inspection-requests-card']}`}>
            <div className={styles['card-header']}>
              <div>
                <h3 className={styles['card-title']}>Crop Report Requests</h3>
                <p className={styles['card-subtitle']}>Farmers asking for their latest supervisor report</p>
              </div>
              <span className={`${styles.badge} ${styles['badge-red']}`}>{reportNotifications.length} New</span>
            </div>
            <div className={styles['inspection-requests-list']}>
              {reportNotifications.length === 0 && <div className={styles['no-data']}>No crop report requests.</div>}
              {reportNotifications.map((notification) => {
                const farmer = farmers.find((item) => Number(item.id) === Number(notification.farmerId));
                const farmerName = notification.farmerName || farmer?.ownerName || farmer?.name || `Farmer #${notification.farmerId || '—'}`;
                const cropName = notification.cropName || farmer?.currentCrop?.name || farmer?.activeCropName;
                const farmName = farmer?.farmName || farmer?.farm?.name;
                return (
                <div key={notification.id} className={`${styles['inspection-request-item']} ${styles['report-request-item']}`}>
                  <div className={styles['report-request-heading']}>
                    <div className={styles['req-farmer']}>{farmerName}</div>
                    <span className={`${styles['req-status-badge']} ${notification.read ? '' : styles.pending}`}>{notification.read ? 'Viewed' : 'New request'}</span>
                  </div>
                  <div className={styles['report-request-facts']}>
                    <div><span>Requested report</span><strong>{cropName || (notification.cropId ? 'Selected crop' : 'Latest farm report')}</strong></div>
                    {notification.farmerId && <div><span>Farmer ID</span><strong>#{notification.farmerId}</strong></div>}
                    {farmName && <div><span>Farm</span><strong>{farmName}</strong></div>}
                    {notification.cropSeason && <div><span>Season</span><strong>{notification.cropSeason}</strong></div>}
                    {notification.cropField && <div><span>Field</span><strong>{notification.cropField}</strong></div>}
                    {notification.cropId && <div><span>Crop ID</span><strong>#{notification.cropId}</strong></div>}
                  </div>
                  <div className={styles['req-message']}>{notification.body || notification.title}</div>
                  <div className={styles['req-footer']}>
                    <span className={styles['req-date']}>Requested {notification.createdAt ? new Date(notification.createdAt).toLocaleString() : 'date unavailable'}</span>
                  </div>
                  {activeReportRequest?.id === notification.id && reportEditorLoading ? (
                    <div className={styles['no-data']}>Loading the saved report…</div>
                  ) : activeReportRequest?.id === notification.id ? (
                    <form onSubmit={submitSeasonPlan} className={styles['report-plan-form']}>
                      <div className={styles['report-editor-heading']}>
                        <strong>{editingReportId ? 'Edit crop report' : 'Write crop report'}</strong>
                        <button type="button" className={styles['view-all-link']} onClick={() => { setActiveReportRequest(null); setEditingReportId(null); }}>Cancel</button>
                      </div>
                      <label>Recommended next-season crop<input required value={seasonPlan.crop} onChange={(e) => setSeasonPlan((form) => ({ ...form, crop: e.target.value }))} /></label>
                      <label>Maximum investment (₹)<input required min="0" type="number" value={seasonPlan.maxInvestment} onChange={(e) => setSeasonPlan((form) => ({ ...form, maxInvestment: e.target.value }))} /></label>
                      <label>Crop health<textarea required rows="2" value={seasonPlan.cropHealth} onChange={(e) => setSeasonPlan((form) => ({ ...form, cropHealth: e.target.value }))} /></label>
                      <label>Pest signs<textarea required rows="2" value={seasonPlan.pestObservations} onChange={(e) => setSeasonPlan((form) => ({ ...form, pestObservations: e.target.value }))} /></label>
                      <label>Disease signs<textarea required rows="2" value={seasonPlan.diseaseObservations} onChange={(e) => setSeasonPlan((form) => ({ ...form, diseaseObservations: e.target.value }))} /></label>
                      <label>Land / soil condition<textarea required rows="2" value={seasonPlan.landCondition} onChange={(e) => setSeasonPlan((form) => ({ ...form, landCondition: e.target.value }))} /></label>
                      <label>Water condition<textarea required rows="2" value={seasonPlan.waterCondition} onChange={(e) => setSeasonPlan((form) => ({ ...form, waterCondition: e.target.value }))} /></label>
                      <label>Season weather<textarea required rows="2" value={seasonPlan.weather} onChange={(e) => setSeasonPlan((form) => ({ ...form, weather: e.target.value }))} /></label>
                      <label>Predictive plan<textarea required rows="3" value={seasonPlan.plan} onChange={(e) => setSeasonPlan((form) => ({ ...form, plan: e.target.value }))} /></label>
                      <button className={styles['req-accept-btn']} type="submit" disabled={reportSaving}>{reportSaving ? 'Saving…' : editingReportId ? 'Update report' : 'Send crop report'}</button>
                    </form>
                  ) : (
                    <button className={styles['req-accept-btn']} disabled={!notification.farmerId || reportEditorLoading} onClick={() => openSeasonReportEditor(notification)}>
                      {notification.farmerId ? 'Write / edit report' : 'Farmer details unavailable'}
                    </button>
                  )}
                </div>
                );
              })}
            </div>
          </div>

          <div className={`${styles.card} ${styles['inspection-requests-card']}`}>
            <div className={styles['card-header']}>
              <div>
                <h3 className={styles['card-title']}>Inspection Requests</h3>
                <p className={styles['card-subtitle']}>From farmers</p>
              </div>
              <span className={`${styles.badge} ${styles['badge-red']}`}>{pendingInspectionReqs.length} Pending</span>
            </div>
            <div className={styles['inspection-requests-list']}>
              {inspectionReqState === 'loading' && <div className={styles.loading}>Loading...</div>}
              {inspectionReqState === 'error' && <div className={styles['no-data']}>Failed to load inspection requests.</div>}
              {inspectionReqState === 'ready' && pendingInspectionReqs.length === 0 && <div className={styles['no-data']}>No pending inspection requests from farmers.</div>}
              {inspectionReqState === 'ready' && pendingInspectionReqs.map((req) => {
                const date = req.createdAt ? new Date(req.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : '';
                const preferred = req.preferredDate ? String(req.preferredDate).slice(0, 10) : '';
                const busy = respondingRequestId === req.id;
                return (
                  <div
                    key={req.id}
                    className={styles['inspection-request-item']}
                    data-testid={`supervisor-inspection-request-${req.id}`}
                  >
                    <div className={styles['req-farmer']}>{req.farmerName || 'Farmer'}</div>
                    <div className={styles['req-type']}>{req.requestType || 'inspection'}{req.farmName ? ` • ${req.farmName}` : ''}</div>
                    {preferred ? <div className={styles['req-date']}>Preferred date: {preferred}</div> : null}
                    {req.message && <div className={styles['req-message']}>{req.message}</div>}
                    <div className={styles['req-footer']}>
                      <span className={styles['req-date']}>{date}</span>
                      <span className={`${styles['req-status-badge']} ${styles.pending}`}>Pending</span>
                    </div>
                    <div className={styles['req-actions']}>
                      <button
                        type="button"
                        className={styles['req-accept-btn']}
                        data-testid={`accept-request-${req.id}`}
                        disabled={busy}
                        onClick={() => handleInspectionRequest(req.id, 'accepted')}
                      >
                        {busy ? 'Saving…' : 'Accept'}
                      </button>
                      <button
                        type="button"
                        className={styles['req-reject-btn']}
                        data-testid={`reject-request-${req.id}`}
                        disabled={busy}
                        onClick={() => openDeclineModal(req.id)}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className={styles['bottom-actions']}>
          <button className={styles['bottom-action-btn']} onClick={() => onNavigate('report-issue')}>
            <div className={styles.icon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                <line x1="12" y1="9" x2="12" y2="13" />
                <line x1="12" y1="17" x2="12.01" y2="17" />
              </svg>
            </div>
            <span>Report Issue</span>
          </button>

          <button className={styles['bottom-action-btn']} onClick={() => onNavigate('supervisor-analytics')}>
            <div className={styles.icon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
              </svg>
            </div>
            <span>Reports & Analytics</span>
          </button>

          <button className={styles['bottom-action-btn']} onClick={() => onNavigate('crop-timelines')}>
            <div className={styles.icon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 22c-4-3-8-7-8-12a8 8 0 0116 0c0 5-4 9-8 12z" />
                <circle cx="12" cy="10" r="3" />
              </svg>
            </div>
            <span>Crop Timelines</span>
          </button>

          <button className={styles['bottom-action-btn']} onClick={() => onNavigate('crop-plans')}>
            <div className={styles.icon}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 01-2 2H5a2 2 0 01-2-2V5a2 2 0 012-2h11" />
              </svg>
            </div>
            <span>Crop Plans</span>
          </button>

          <div className={styles['bottom-chat-wrapper']} ref={dashChatWrapperRef}>
            <button className={styles['bottom-action-btn']} onClick={() => setDashChatOpen((v) => !v)}>
              <div className={styles.icon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
              </div>
              <span>Chat</span>
            </button>
            {dashChatOpen && (
              <div className={styles['chat-dropdown-menu']}>
                <div className={styles['chat-dropdown-header']}>Select a Farmer to Chat</div>
                <div className={styles['chat-dropdown-list']}>
                  {overviewState === 'loading' && <div className={styles.loading}>Loading farmers...</div>}
                  {overviewState !== 'loading' && farmers.length === 0 && (
                    <div className={styles['chat-dropdown-empty']}>No farmers assigned yet.</div>
                  )}
                  {farmers.map((farm) => {
                    const name = farm.ownerName || 'Unknown Farmer';
                    return (
                      <div
                        key={farm.id}
                        className={styles['chat-dropdown-item']}
                        onClick={() => { setDashChatOpen(false); openChatWithFarmer(farm.id, name, farm.name || 'Farm'); }}
                      >
                        <div className={styles['farmer-avatar']}>{name.charAt(0).toUpperCase()}</div>
                        <div className={styles['farmer-info']}>
                          <div className={styles['farmer-name']}>{name}</div>
                          <div className={styles['farmer-farm']}>{farm.name || 'Farm'}</div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

      </main>

      <footer className={styles['main-footer']}>
        <p>© 2024 AgriTrack Systems. All rights reserved. Enterprise Version 2.4.0</p>
      </footer>

      {respondForm.id !== null && respondReq && (
        <div className={`${styles['modal-overlay']} ${styles.active}`} onClick={(e) => { if (e.target === e.currentTarget) { setRespondForm({ id: null, action: 'accepted', reason: '' }); document.body.style.overflow = ''; } }}>
          <div className={styles.modal}>
            <div className={styles['modal-header']}>
              <h3>Respond to Supervision Request</h3>
              <button className={styles['modal-close']} onClick={() => { setRespondForm({ id: null, action: 'accepted', reason: '' }); document.body.style.overflow = ''; }}>&times;</button>
            </div>
            <form onSubmit={submitRespondForm}>
              <div className={styles['request-summary-box']}>
                <div style={{ display: 'grid', gap: 8, fontSize: 13 }}>
                  <div><strong>Farmer:</strong> {respondReq.farmerName}</div>
                  <div><strong>Email:</strong> {respondReq.farmerEmail || 'N/A'}</div>
                  <div><strong>Phone:</strong> {respondReq.farmerPhone || 'N/A'}</div>
                  <div><strong>Farm Location:</strong> {respondReq.farmerLocation || 'Not provided'}</div>
                  <div><strong>Land Area:</strong> {respondReq.farmArea ? formatArea(respondReq.farmArea, respondReq.farmAreaUnit) : respondReq.farmSize || 'Not specified'}</div>
                  <div><strong>Billing Cycle:</strong> {respondReq.billingCycle || 'monthly'}</div>
                  <hr style={{ margin: '8px 0', borderColor: '#E2E8F0' }} />
                  <div><strong>Requested Plan:</strong> {respondReq.planSnapshot?.title || 'Supervision Plan'}</div>
                  <div><strong>Plan Price:</strong> ₹{respondReq.planSnapshot?.price || 0} <span style={{ fontSize: 11, color: '#64748B' }}>/ {respondReq.planSnapshot?.duration || '3 Months'}</span></div>
                  <div><strong>Calculated Price (with farm size):</strong> ₹{respondReq.calculatedPrice || respondReq.planSnapshot?.price || 0}/mo</div>
                  <div><strong>Total Price:</strong> ₹{respondReq.totalPrice || respondReq.planSnapshot?.price || 0}</div>
                  <div><strong>Services Included:</strong> {(Array.isArray(respondReq.planSnapshot?.services) ? respondReq.planSnapshot.services : [respondReq.planSnapshot?.services || 'General Supervision & Advisory']).join(', ')}</div>
                  <div><strong>Frequency:</strong> {respondReq.planSnapshot?.frequency || 'Weekly'}</div>
                  <div><strong>Target Crops:</strong> {(respondReq.planSnapshot?.targetCrops || []).join(', ')}</div>
                  <hr style={{ margin: '8px 0', borderColor: '#E2E8F0' }} />
                  <div><strong>Requested Start Date:</strong> {respondReq.requestedStartDate || 'Immediate'}</div>
                  <div><strong>Submitted On:</strong> {respondReq.createdAt ? new Date(respondReq.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : 'Recently'}</div>
                  {respondReq.notes && <div style={{ marginTop: 8, padding: 8, background: '#FEF3C7', borderRadius: 6, fontStyle: 'italic', color: '#92400E' }}><strong>Farmer Notes:</strong> "{respondReq.notes}"</div>}
                </div>
              </div>
              <div className={styles['form-group']}>
                <label htmlFor="respondActionSelect">Action <span className={styles.required}>*</span></label>
                <select id="respondActionSelect" required value={respondForm.action} onChange={(e) => setRespondForm((f) => ({ ...f, action: e.target.value }))}>
                  <option value="accepted">Accept Request & Start Supervision</option>
                  <option value="rejected">Decline Request</option>
                </select>
              </div>
              {respondForm.action === 'rejected' && (
                <div className={styles['form-group']}>
                  <label htmlFor="rejectionReasonInput">Reason for Declining</label>
                  <textarea id="rejectionReasonInput" rows="2" placeholder="Provide a brief explanation for the farmer..." value={respondForm.reason} onChange={(e) => setRespondForm((f) => ({ ...f, reason: e.target.value }))} />
                </div>
              )}
              <div className={styles['modal-actions']}>
                <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-cancel']}`} onClick={() => { setRespondForm({ id: null, action: 'accepted', reason: '' }); document.body.style.overflow = ''; }}>Cancel</button>
                <button type="submit" className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`}>Submit Response</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {declineRequest.id !== null && (
        <div
          className={`${styles['modal-overlay']} ${styles.active}`}
          onClick={(e) => { if (e.target === e.currentTarget) closeDeclineModal(); }}
        >
          <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="declineTitle">
            <div className={styles['modal-header']}>
              <h3 id="declineTitle">Decline Inspection Request</h3>
              <button
                type="button"
                className={styles['modal-close']}
                onClick={closeDeclineModal}
                aria-label="Close decline dialog"
              >
                &times;
              </button>
            </div>
            <form onSubmit={submitDecline}>
              <p style={{ fontSize: 13, color: '#64748B', marginTop: 0 }}>
                Explain why this inspection request cannot be taken. The reason is shown on the farmer&apos;s dashboard.
              </p>
              <div className={styles['form-group']}>
                <label htmlFor="declineReason">Reason for declining <span className={styles.required}>*</span></label>
                <textarea
                  id="declineReason"
                  data-testid="decline-reason"
                  required
                  rows="3"
                  placeholder="e.g., The requested date is outside my visit schedule."
                  value={declineRequest.reason}
                  onChange={(e) => setDeclineRequest((form) => ({ ...form, reason: e.target.value }))}
                />
              </div>
              <div className={styles['modal-actions']}>
                <button type="button" className={`${styles['modal-btn']} ${styles['modal-btn-cancel']}`} onClick={closeDeclineModal}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`}
                  data-testid="confirm-decline"
                  disabled={!declineRequest.reason.trim() || respondingRequestId !== null}
                >
                  {respondingRequestId !== null ? 'Sending…' : 'Send decline'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showLogoutModal && (
        <div id="logoutModal" className={`${styles['modal-overlay']} ${styles.active} ${styles['logout-modal']}`} onClick={(e) => { if (e.target === e.currentTarget) { setShowLogoutModal(false); document.body.style.overflow = ''; } }}>
          <div className={styles['modal-content']}>
            <div className={styles['modal-icon']}>
              <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
            </div>
            <h3 className={styles['modal-title']}>Logout</h3>
            <p className={styles['modal-desc']}>Are you sure you want to logout from your account?</p>
            <div className={styles['modal-actions']}>
              <button className={`${styles['modal-btn']} ${styles['modal-btn-cancel']}`} onClick={() => { setShowLogoutModal(false); document.body.style.overflow = ''; }}>Cancel</button>
              <button className={`${styles['modal-btn']} ${styles['modal-btn-confirm']}`} onClick={performLogout}>Logout</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
