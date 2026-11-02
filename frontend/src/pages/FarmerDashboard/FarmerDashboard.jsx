import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import StatCard from '../../components/StatCard/StatCard';
import DashboardCard from '../../components/DashboardCard/DashboardCard';
import ActionCard from '../../components/ActionCard/ActionCard';
import QuickActionButton from '../../components/QuickActionButton/QuickActionButton';

import FarmerHeader from './components/FarmerHeader';
import SupervisorCard from './components/SupervisorCard';
import OnboardingProgress from './components/OnboardingProgress';

import CropsList from './components/CropsList';
import RemindersList from './components/RemindersList';
import SuggestionsList from './components/SuggestionsList';
import WarningsList from './components/WarningsList';
import { buildFarmWarnings } from '../WarningsAlerts/warningData';
import RequestInspectionModal from './components/RequestInspectionModal';
import InspectionRequestsCard from './components/InspectionRequestsCard';
import LogoutModal from './components/LogoutModal';
import { apiClient } from '../../services/apiClient';

import attendanceIcon from '../../assets/farmer-dashboard/Attendance.png';
import calendarIcon from '../../assets/farmer-dashboard/calendar.png';
import issuesIcon from '../../assets/farmer-dashboard/issues.png';
import leafIcon from '../../assets/farmer-dashboard/leaf.png';
import peopleIcon from '../../assets/farmer-dashboard/people.png';
import reportsIcon from '../../assets/farmer-dashboard/Reports.png';
import resourceIcon from '../../assets/farmer-dashboard/resource.png';
import rupeeIcon from '../../assets/farmer-dashboard/rupee.png';
import tasksIcon from '../../assets/farmer-dashboard/Tasks.png';
import timelineIcon from '../../assets/farmer-dashboard/timeline.png';
import warningsIcon from '../../assets/farmer-dashboard/warnings.png';
import workerIcon from '../../assets/farmer-dashboard/worker.png';

import './FarmerDashboard.css';

const API_BASE = window.BYTEFLOW_API_BASE || window.__API_BASE__ || '/api';

const routeMap = {
  addCrop: 'crop-planning',
  alerts: 'warnings-alerts',
  chat: 'chat-with-supervisor',
  profile: 'profile-setting-farmer',
  crops: 'crop-planning',
  workers: 'worker-management-farmer',
  timeline: 'crop-timeline',
  finance: 'finance',
  resources: 'resource-management',
  
  reports: 'report-analytics',
  tasks: 'tasks',
  attendance: 'attendance',
  wages: 'worker-management-farmer',
  issues: 'issues',
  inspection: 'inspections',
  findSupervisors: 'find-supervisor',
  payment: 'payment',
  completeProfile: 'complete-profile',
  login: 'login',
};

const initialDashboardData = {
  crops: [],
  tasks: [],
  users: [],
  issues: [],
  suggestions: [],
  resources: [],
};

async function apiRequest(endpoint, options = {}) {
  const token = localStorage.getItem('accessToken');
  const response = await fetch(`${API_BASE}${endpoint}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      'x-role': localStorage.getItem('userRole') || 'Farmer',
      'x-user-id': localStorage.getItem('userId') || '',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...options.headers,
    },
  });
  const text = await response.text();
  const payload = text ? JSON.parse(text) : {};
  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || 'Request failed');
  }
  return payload.data ?? payload;
}

function redirectTo(path) {
  if (!path) return;
  if (path.includes('find-supervisor')) {
    window.location.href = '/farmer/supervisors';
    return;
  }
  if (path.includes('farmer-payment') || path.includes('payment')) {
    window.location.href = '/farmer/payment';
    return;
  }
  if (path.includes('complete-farmer-profile') || path.includes('complete-profile')) {
    window.location.href = '/farmer/complete-profile';
    return;
  }
  if (path.includes('crop-planning') || path === 'crops' || path.startsWith('/farmer/crops')) {
    window.location.href = '/farmer/crops';
    return;
  }
  if (path === 'wages' || path === 'worker-management-farmer') {
    window.location.href = '/farmer/workers';
    return;
  }
  window.location.href = path;
}

export default function FarmerDashboard({ onNavigate }) {
  const [dashboardData, setDashboardData] = useState(initialDashboardData);
  const [supervisionStatus, setSupervisionStatus] = useState(null);
  const [supervisionError, setSupervisionError] = useState(null);
  const [requestModalOpen, setRequestModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [toast, setToast] = useState(null);

  // Inspection request history is server state: fetched on mount and after a
  // successful submit so status changes survive a reload.
  const [inspectionRequests, setInspectionRequests] = useState([]);
  const [inspectionReqState, setInspectionReqState] = useState('loading');
  const [inspectionReqError, setInspectionReqError] = useState(null);
  const [requestSubmitting, setRequestSubmitting] = useState(false);
  // Synchronous re-entry guard: two click events can fire before React commits
  // the `requestSubmitting` state, so state alone does not stop a double POST.
  const requestSubmittingRef = useRef(false);
  const [requestError, setRequestError] = useState(null);
  const [requestFormKey, setRequestFormKey] = useState(0);

  const userName = localStorage.getItem('userName') || 'Farmer';
  const userId = localStorage.getItem('userId');
  const fullAccess = supervisionStatus ? !supervisionStatus.locked : true;
  const dashboardWarnings = useMemo(
    () => buildFarmWarnings({ issues: dashboardData.issues, resources: dashboardData.resources }),
    [dashboardData.issues, dashboardData.resources],
  );

  const stats = useMemo(() => {
    const activeTasks = dashboardData.tasks.filter((task) =>
      ['pending', 'in-progress'].includes(task.status)
    ).length;
    const workers = dashboardData.users.filter((user) => user.role === 'Worker').length;
    const highAlerts = dashboardWarnings.filter((warning) => warning.priority === 'high').length;
    return { activeTasks, workers, highAlerts };
  }, [dashboardData, dashboardWarnings]);

  function showToast(message, type = 'success') {
    setToast({ message, type });
  }

  function handleRestrictedFeatureClick(featureName, callback) {
    if (fullAccess) {
      callback();
      return;
    }

    const state = supervisionStatus?.state;
    if (state === 'no_supervisor') {
      showToast('Please choose a supervisor first to access this feature.', 'error');
      window.setTimeout(() => {
        if (onNavigate) {
          onNavigate('find-supervisor');
        } else {
          redirectTo(routeMap.findSupervisors);
        }
      }, 1200);
    } else if (state === 'request_pending') {
      showToast('Your supervisor request is pending approval.', 'error');
    } else if (state === 'payment_pending') {
      showToast('Please complete your payment to access this feature.', 'error');
      window.setTimeout(() => {
        if (onNavigate) {
          onNavigate('payment');
        } else {
          redirectTo(routeMap.payment);
        }
      }, 1200);
    } else if (state === 'profile_incomplete') {
      showToast('Please complete your farmer profile first.', 'error');
      window.setTimeout(() => {
        if (onNavigate) {
          onNavigate('complete-profile');
        } else {
          redirectTo(routeMap.completeProfile);
        }
      }, 1200);
    } else {
      showToast(
        supervisionStatus?.message || `${featureName} is locked until onboarding is complete.`,
        'error'
      );
    }
  }

  async function loadDashboardData() {
    try {
      const [crops, tasks, users, issues, resources] = await Promise.all([
        apiRequest('/crops').catch(() => []),
        apiRequest('/tasks').catch(() => []),
        apiRequest('/users').catch(() => []),
        apiRequest('/issues').catch(() => []),
        apiRequest('/resources').catch(() => []),
      ]);
      setDashboardData((current) => ({
        ...current,
        crops: crops || [],
        tasks: tasks || [],
        users: users || [],
        issues: issues || [],
        resources: resources || [],
      }));
    } catch {
      // Graceful fallback for offline / mock mode
    }
  }

  async function loadSuggestions() {
    if (!userId) return;
    try {
      const suggestions = await apiRequest(`/suggestions/farmer/${userId}`);
      setDashboardData((current) => ({
        ...current,
        suggestions: (suggestions || []).filter((s) => s.status !== 'addressed'),
      }));
    } catch {
      setDashboardData((current) => ({ ...current, suggestions: [] }));
    }
  }

  async function loadSupervisionStatus() {
    try {
      setSupervisionError(null);
      const status = await apiRequest('/supervisions/my-status');
      sessionStorage.setItem('supervisorStatus', JSON.stringify(status));
      setSupervisionStatus(status);
    } catch (err) {
      const cached = sessionStorage.getItem('supervisorStatus');
      if (cached) {
        try {
          setSupervisionStatus(JSON.parse(cached));
          return;
        } catch {
          // Ignore corrupt cache
        }
      }
      setSupervisionStatus({
        state: 'no_supervisor',
        locked: false,
        message: 'Choose a verified supervisor and plan to activate FarmOps features.',
      });
    }
  }

  const loadInspectionRequests = useCallback(async () => {
    setInspectionReqError(null);
    // Keep showing the current rows while refreshing; only surface the loading
    // state on the first load or when retrying after an error.
    setInspectionReqState((current) => (current === 'ready' ? 'ready' : 'loading'));
    try {
      const data = await apiClient.getInspectionRequests();
      setInspectionRequests(Array.isArray(data) ? data : []);
      setInspectionReqState('ready');
    } catch (err) {
      setInspectionReqState('error');
      setInspectionReqError(err?.message || 'Could not load inspection requests.');
    }
  }, []);

  useEffect(() => {
    // Check URL parameters on mount
    const params = new URLSearchParams(window.location.search);
    if (params.get('paid') === '1') {
      showToast('Payment confirmed! All FarmOps features are unlocked.', 'success');
    } else if (params.get('locked') === '1') {
      window.setTimeout(() => {
        handleRestrictedFeatureClick('Locked Feature', () => {});
      }, 300);
    }

    loadDashboardData();
    loadSuggestions();
    loadSupervisionStatus();
    loadInspectionRequests();

    const dashboardInterval = window.setInterval(() => {
      loadDashboardData();
      // Keeps the requests card current while a supervisor decides.
      loadInspectionRequests();
    }, 30000);

    return () => {
      window.clearInterval(dashboardInterval);
    };
  }, [userId, loadInspectionRequests]);

  // Toast timer
  useEffect(() => {
    if (!toast) return undefined;
    const timer = window.setTimeout(() => setToast(null), 3000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  function handleOpenChat() {
    if (!fullAccess) {
      handleRestrictedFeatureClick('Chat with Supervisor', () => {});
      return;
    }
    const sup = supervisionStatus?.assigned || supervisionStatus?.assignedSupervisor;
    const supId = sup?.supervisorId || localStorage.getItem('chatWithUserId');
    const supName = sup?.supervisorName || sup?.name || localStorage.getItem('chatWithUserName') || 'Supervisor';

    if (supId) {
      localStorage.setItem('chatWithUserId', supId.toString());
      localStorage.setItem('chatWithUserName', supName);
      onNavigate('chat-with-supervisor');
    } else {
      showToast('No supervisor assigned to your account.', 'error');
    }
  }

  async function markSuggestionDone(suggestionId) {
    setDashboardData((current) => ({
      ...current,
      suggestions: current.suggestions.filter((s) => s.id !== suggestionId),
    }));
    try {
      await apiRequest(`/suggestions/${suggestionId}`, {
        method: 'PUT',
        body: JSON.stringify({ status: 'addressed' }),
      });
      showToast('Suggestion marked as done!');
    } catch {
      showToast('Failed to mark suggestion as done.', 'error');
    }
  }

  function openRequestInspectionModal() {
    setRequestError(null);
    setRequestModalOpen(true);
  }

  function closeRequestInspectionModal() {
    if (requestSubmitting) return;
    setRequestModalOpen(false);
    setRequestError(null);
  }

  async function submitInspectionRequest(event) {
    event.preventDefault();
    // Guard against a double click landing two POSTs before React re-renders.
    if (requestSubmittingRef.current || requestSubmitting) return;
    requestSubmittingRef.current = true;

    const formData = new FormData(event.currentTarget);
    const requestData = {
      requestType: formData.get('requestType') || 'inspection',
      farmName: (formData.get('farmName') || '').trim() || undefined,
      preferredDate: formData.get('preferredDate') || undefined,
      message: (formData.get('requestMessage') || '').trim() || undefined,
    };

    setRequestSubmitting(true);
    setRequestError(null);
    try {
      await apiClient.requestInspection(requestData);
      showToast('Request submitted successfully!');
      setRequestModalOpen(false);
      // Remount the form so the next request starts blank.
      setRequestFormKey((key) => key + 1);
      await loadInspectionRequests();
    } catch (err) {
      // Surface the backend message (409 duplicate pending request / 400 no
      // supervisor) instead of a generic failure, and keep the modal open.
      const message = err?.message || 'Failed to submit request.';
      setRequestError(message);
      showToast(message, 'error');
    } finally {
      requestSubmittingRef.current = false;
      setRequestSubmitting(false);
    }
  }

  function logout() {
    localStorage.clear();
    sessionStorage.removeItem('supervisorStatus');
    redirectTo(routeMap.login);
  }

  const pendingTasks = fullAccess
    ? dashboardData.tasks.filter((task) => task.status === 'pending').slice(0, 4)
    : [];
  const lowStockReminders = fullAccess
    ? dashboardData.resources
        .filter((resource) => {
          const quantity = Number(resource.quantity);
          const threshold = Number(resource.threshold);
          const status = String(resource.status || '').toLowerCase();
          return ['low', 'out', 'poor'].includes(status)
            || (Number.isFinite(quantity) && Number.isFinite(threshold) && quantity <= threshold);
        })
        .map((resource) => ({
          id: `resource-${resource.id}`,
          title: `${resource.name || 'Resource'} is low in stock`,
          reminderDetail: `Stock: ${resource.quantity} ${resource.unit || ''} · Threshold: ${resource.threshold ?? 0} ${resource.unit || ''}`.trim(),
          priority: 'high',
          type: 'resource',
        }))
    : [];
  const reminders = [...lowStockReminders, ...pendingTasks];
  const activeWarnings = fullAccess ? dashboardWarnings.slice(0, 4) : [];
  const currentCrops = fullAccess ? dashboardData.crops.slice(0, 4) : [];
  const suggestions = fullAccess ? dashboardData.suggestions : [];

  let lockedMessage = 'Complete supervisor onboarding to access this feature.';
  if (supervisionStatus?.state === 'no_supervisor') {
    lockedMessage = 'Choose a supervisor to unlock farm features.';
  } else if (supervisionStatus?.state === 'request_pending') {
    lockedMessage = 'Waiting for your supervisor to accept your request.';
  } else if (supervisionStatus?.state === 'payment_pending') {
    lockedMessage = 'Complete payment to unlock all farm features.';
  }

  const actionCardsRow1 = [
    {
      icon: leafIcon,
      title: 'Crop Planning',
      description: 'Plan and manage crop cycles',
      buttonLabel: 'Manage Crops',
      route: routeMap.crops,
    },
    {
      icon: workerIcon,
      title: 'Worker Management',
      description: 'Assign tasks and monitor workers',
      buttonLabel: 'Manage Workers',
      route: routeMap.workers,
    },
    {
      icon: timelineIcon,
      title: 'Activity Timeline',
      description: 'Track all farm activities',
      buttonLabel: 'View Timeline',
      route: routeMap.timeline,
    },
  ];

  const actionCardsRow2 = [
    {
      icon: rupeeIcon,
      title: 'Finance Management',
      description: 'Track farm income and expenses',
      buttonLabel: 'Manage Finances',
      route: routeMap.finance,
    },
    {
      icon: resourceIcon,
      title: 'Resource Management',
      description: 'Track seeds, fertilizers & equipment',
      buttonLabel: 'Manage Resources',
      route: routeMap.resources,
    },
    
    {
      icon: reportsIcon,
      title: 'Reports & Analytics',
      description: 'Generate reports and insights',
      buttonLabel: 'View Reports',
      route: routeMap.reports,
    },
  ];

  return (
    <div className="farmer-dashboard">
      <div className="dashboard-wrapper">
        <FarmerHeader
          userName={userName}
          highAlerts={fullAccess ? stats.highAlerts : 0}
          onAddCrop={() =>
            handleRestrictedFeatureClick('Add Crop', () =>
              onNavigate ? onNavigate(routeMap.addCrop) : redirectTo(routeMap.addCrop)
            )
          }
          onAlerts={() =>
            handleRestrictedFeatureClick('Alerts', () => onNavigate(routeMap.alerts))
          }
          onChat={handleOpenChat}
          onProfile={() => onNavigate(routeMap.profile)}
          onLogout={() => setLogoutModalOpen(true)}
        />

        <main className="main-content">
          <SupervisorCard
            status={supervisionStatus}
            error={supervisionError}
            onFindSupervisor={() => (onNavigate ? onNavigate('find-supervisor') : redirectTo(routeMap.findSupervisors))}
            onPayment={() => (onNavigate ? onNavigate('payment') : redirectTo(routeMap.payment))}
            onChat={handleOpenChat}
            onRetry={loadSupervisionStatus}
          />

          <OnboardingProgress
            status={supervisionStatus}
            onPayment={() => (onNavigate ? onNavigate('payment') : redirectTo(routeMap.payment))}
            onFindSupervisor={() => (onNavigate ? onNavigate('find-supervisor') : redirectTo(routeMap.findSupervisors))}
          />

          <div className="stats-row">
            <StatCard
              className="gradient-green"
              icon={tasksIcon}
              label="Active Tasks"
              value={fullAccess ? stats.activeTasks : '-'}
            />
            <StatCard
              className="gradient-blue"
              icon={peopleIcon}
              label="Workers"
              value={fullAccess ? stats.workers : '-'}
            />
            <StatCard
              className="gradient-red"
              icon={warningsIcon}
              label="High Alerts"
              value={fullAccess ? stats.highAlerts : '-'}
            />
          </div>

          <div className="inspection-requests-row">
            <InspectionRequestsCard
              requests={inspectionRequests}
              state={inspectionReqState}
              error={inspectionReqError}
              onRetry={loadInspectionRequests}
            />
          </div>

          <div className="cards-row">
            <DashboardCard title="Reminders" className="reminders-card">
              <div className="reminders-list" id="reminders-list">
                <RemindersList
                  tasks={reminders}
                  locked={!fullAccess}
                  lockedMessage={lockedMessage}
                />
              </div>
            </DashboardCard>

            <DashboardCard title="Warnings" className="warnings-card">
              <div className="warnings-list" id="warnings-list">
                <WarningsList
                  warnings={activeWarnings}
                  locked={!fullAccess}
                  lockedMessage={lockedMessage}
                  onWarningClick={() =>
                    handleRestrictedFeatureClick('Alerts', () => onNavigate(routeMap.alerts))
                  }
                />
              </div>
            </DashboardCard>

            <DashboardCard title="Current Crops" className="crops-card">
              <div className="crops-list" id="crops-list">
                <CropsList
                  crops={currentCrops}
                  locked={!fullAccess}
                  lockedMessage={lockedMessage}
                  onCropClick={(crop) =>
                    handleRestrictedFeatureClick('Crop Details', () =>
                      (onNavigate ? onNavigate(routeMap.crops) : redirectTo('/farmer/crops'))
                    )
                  }
                />
              </div>
            </DashboardCard>

            <DashboardCard title="Suggestions from Supervisor" className="suggestions-card">
              <div className="suggestions-list" id="suggestions-list">
                <SuggestionsList
                  suggestions={suggestions}
                  locked={!fullAccess}
                  lockedMessage={lockedMessage}
                  onMarkDone={markSuggestionDone}
                />
              </div>
            </DashboardCard>
          </div>

          <div className="action-cards-row sticky-row">
            {actionCardsRow1.map((card) => (
              <ActionCard
                key={card.title}
                {...card}
                onClick={() =>
                  handleRestrictedFeatureClick(card.title, () => {
                    // Legacy view keys must go through the router (VIEW_PATHS);
                    // a raw href turns them into unregistered URLs.
                    if (card.route.startsWith('http') || card.route.startsWith('../')) {
                      redirectTo(card.route);
                    } else if (onNavigate) {
                      onNavigate(card.route);
                    } else {
                      redirectTo(card.route);
                    }
                  })
                }
              />
            ))}
          </div>

          <div className="action-cards-row sticky-row">
            {actionCardsRow2.map((card) => (
              <ActionCard
                key={card.title}
                {...card}
                onClick={() =>
                  handleRestrictedFeatureClick(card.title, () => {
                    if (card.route.startsWith('../') || card.route.startsWith('http')) {
                      redirectTo(card.route);
                    } else {
                      onNavigate(card.route);
                    }
                  })
                }
              />
            ))}
          </div>

          <div className="quick-actions">
            <QuickActionButton
              icon={tasksIcon}
              label="Tasks"
              onClick={() =>
                handleRestrictedFeatureClick('Tasks', () => onNavigate(routeMap.tasks))
              }
            />
            <QuickActionButton
              icon={attendanceIcon}
              label="Attendance"
              onClick={() =>
                handleRestrictedFeatureClick('Attendance', () => onNavigate(routeMap.attendance))
              }
            />
            <QuickActionButton
              icon={rupeeIcon}
              label="Wages"
              onClick={() =>
                handleRestrictedFeatureClick('Wages', () => {
                  if (onNavigate) {
                    onNavigate(routeMap.wages);
                  } else {
                    redirectTo(routeMap.wages);
                  }
                })
              }
            />
            <QuickActionButton
              icon={issuesIcon}
              label="Issues"
              onClick={() =>
                handleRestrictedFeatureClick('Issues', () => onNavigate(routeMap.issues))
              }
            />
            <QuickActionButton
              icon={calendarIcon}
              label="Request Inspection"
              onClick={() =>
                handleRestrictedFeatureClick('Request Inspection', openRequestInspectionModal)
              }
            />
          </div>
        </main>
      </div>

      <RequestInspectionModal
        key={requestFormKey}
        active={requestModalOpen}
        onClose={closeRequestInspectionModal}
        onSubmit={submitInspectionRequest}
        submitting={requestSubmitting}
        error={requestError}
      />

      <LogoutModal
        active={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        onConfirm={logout}
      />

      {toast ? (
        <div className={`toast show ${toast.type === 'error' ? 'error' : ''}`}>
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
