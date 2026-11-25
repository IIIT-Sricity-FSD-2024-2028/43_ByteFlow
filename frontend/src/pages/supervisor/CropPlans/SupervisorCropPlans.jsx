// Crop plans sent to this supervisor.
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ErrorBox, Loading, PageShell, StatusBadge } from '../../../features/cropPlanning/components';
import { cropIcon, money } from '../../../features/cropPlanning/labels';
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import { fetchPlans, selectCropPlanning, uiActions } from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';

const FILTERS = [
  ['todo', 'Needs action', ['pending_supervisor', 'revision_requested', 'cancellation_requested']],
  ['waiting', 'Waiting for farmer', ['changes_requested', 'pending_farmer']],
  ['active', 'Active', ['active']],
  ['all', 'All', null],
];

export default function SupervisorCropPlans() {
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => d(fetchPlans()));
  const { plans, ui } = useSelector(selectCropPlanning);
  const filter = ui.showForm || 'todo';
  const statuses = FILTERS.find(([key]) => key === filter)?.[2];
  const shown = statuses ? plans.items.filter((p) => statuses.includes(p.status)) : plans.items;

  return (
    <PageShell
      title="Crop plans to verify"
      subtitle="Plans your farmers submitted, with their warnings and generated timelines."
      backTo="/supervisor/dashboard"
      icon="📋"
    >
      <nav className="cp-tabs" aria-label="Filter plans">
        {FILTERS.map(([key, label, list]) => (
          <button
            key={key}
            type="button"
            className={`cp-tab ${filter === key ? 'is-active' : ''}`}
            aria-pressed={filter === key}
            onClick={() => dispatch(uiActions.setUi({ showForm: key }))}
          >
            {label}
            <span className="cp-tab-count">{list ? plans.items.filter((p) => list.includes(p.status)).length : plans.items.length}</span>
          </button>
        ))}
      </nav>
      <ErrorBox message={plans.status === 'error' ? plans.error : null} onRetry={() => dispatch(fetchPlans())} />
      {plans.status === 'loading' && <Loading />}
      {plans.status === 'ready' && !shown.length && (
        <div className="cp-card cp-empty">
          <div className="cp-empty-icon" aria-hidden="true">
            ✅
          </div>
          <h3>Nothing here</h3>
          <p>{filter === 'todo' ? 'No crop plans are waiting for your verification.' : 'No crop plans match this filter.'}</p>
        </div>
      )}
      <div className="cp-list">
        {shown.map((p) => (
          <button key={p.id} type="button" className="cp-list-item" onClick={() => navigate(`/supervisor/crop-plans/${p.id}`)}>
            <div className="cp-item-main">
              <div className="cp-crop-icon" aria-hidden="true">
                {cropIcon(p.refCropId || p.cropName)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="cp-item-title">
                  {p.cropName} <span>· {p.season} · {p.farmerName}</span>
                </div>
                <div className="cp-item-meta">
                  <span>
                    Sowing <b>{formatDate(p.sowingDate)}</b>
                  </span>
                  <span>
                    Area <b>{p.area} {p.areaUnit}</b>
                  </span>
                  <span>
                    Budget <b>{money(p.budget)}</b>
                  </span>
                </div>
              </div>
            </div>
            <div className="cp-item-side">
              {(p.needsVerification || p.warningCount > 0) && (
                <span className="cp-item-flag">
                  {p.warningCount ? `${p.warningCount} warning${p.warningCount === 1 ? '' : 's'}` : 'Needs verification'}
                </span>
              )}
              <StatusBadge status={p.status} />
              <span className="cp-chevron" aria-hidden="true">
                ›
              </span>
            </div>
          </button>
        ))}
      </div>
    </PageShell>
  );
}
