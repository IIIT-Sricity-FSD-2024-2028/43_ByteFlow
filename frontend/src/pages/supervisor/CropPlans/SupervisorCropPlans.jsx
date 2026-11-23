// Crop plans sent to this supervisor.
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ErrorBox, Loading, PageShell, StatusBadge } from '../../../features/cropPlanning/components';
import { money } from '../../../features/cropPlanning/labels';
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import { fetchPlans, selectCropPlanning, uiActions } from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';

const FILTERS = [
  ['todo', 'Needs action', ['pending_supervisor', 'revision_requested']],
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
    <PageShell title="Crop plans to verify" subtitle="Plans your farmers submitted, with their warnings and generated timelines." backTo="/supervisor/dashboard">
      <nav className="cp-steps">
        {FILTERS.map(([key, label, list]) => (
          <button key={key} type="button" className={`cp-step ${filter === key ? 'is-active' : ''}`} onClick={() => dispatch(uiActions.setUi({ showForm: key }))}>
            {label} ({list ? plans.items.filter((p) => list.includes(p.status)).length : plans.items.length})
          </button>
        ))}
      </nav>
      <ErrorBox message={plans.status === 'error' ? plans.error : null} onRetry={() => dispatch(fetchPlans())} />
      {plans.status === 'loading' && <Loading />}
      {plans.status === 'ready' && !shown.length && <div className="cp-card cp-state">Nothing here.</div>}
      <div className="cp-list">
        {shown.map((p) => (
          <button key={p.id} type="button" className="cp-list-item" onClick={() => navigate(`/supervisor/crop-plans/${p.id}`)}>
            <div>
              <strong>{p.farmerName}</strong> · {p.cropName} · {p.season}
              <div className="cp-muted">
                Sowing {formatDate(p.sowingDate)} · {p.area} {p.areaUnit} · budget {money(p.budget)}
                {p.needsVerification ? ' · needs verification' : ''}
                {p.warningCount ? ` · ${p.warningCount} warning${p.warningCount === 1 ? '' : 's'}` : ''}
              </div>
            </div>
            <StatusBadge status={p.status} />
          </button>
        ))}
      </div>
    </PageShell>
  );
}
