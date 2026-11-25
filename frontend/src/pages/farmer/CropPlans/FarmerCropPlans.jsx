// The farmer's crop plans and their status.
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { CropWorkspaceTabs, ErrorBox, Loading, PageShell, StatusBadge } from '../../../features/cropPlanning/components';
import { cropIcon, money } from '../../../features/cropPlanning/labels';
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import { fetchHistory, fetchPlans, selectCropPlanning } from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';

const COUNTS = [
  ['Active', ['active'], '', 'Being tracked to harvest'],
  ['Needs you', ['draft', 'changes_requested', 'pending_farmer'], 'is-amber', 'Drafts, changes or a timeline to accept'],
  ['With supervisor', ['pending_supervisor', 'revision_requested', 'cancellation_requested'], 'is-mid', 'Waiting for verification or a decision'],
  ['Completed', ['completed'], 'is-slate', 'Harvested crop cycles'],
];

export default function FarmerCropPlans() {
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => {
    d(fetchPlans());
    d(fetchHistory());
  });
  const { plans, history } = useSelector(selectCropPlanning);

  return (
    <PageShell
      title="Crops"
      subtitle="Plan crop cycles, track their progress, and review completed harvests."
      icon="🌾"
      backTo="/farmer/dashboard"
      actions={
        <button type="button" className="cp-btn cp-primary" onClick={() => navigate('/farmer/crop-plans/new')}>
          + Plan a crop
        </button>
      }
    >
      <CropWorkspaceTabs active="plans" />
      <ErrorBox message={plans.status === 'error' ? plans.error : null} onRetry={() => dispatch(fetchPlans())} />
      {plans.status === 'loading' && <Loading />}
      {plans.status === 'ready' && plans.items.length > 0 && (
        <div className="cp-stats">
          {COUNTS.map(([label, statuses, tone, note]) => (
            <div key={label} className={`cp-stat-card ${tone}`}>
              <div className="cp-stat-label">{label}</div>
              <div className="cp-stat-value">{plans.items.filter((p) => statuses.includes(p.status)).length}</div>
              <div className="cp-stat-note">{note}</div>
            </div>
          ))}
        </div>
      )}
      {plans.status === 'ready' && !plans.items.length && (
        <div className="cp-card cp-empty">
          <div className="cp-empty-icon" aria-hidden="true">
            🌱
          </div>
          <h3>No crop plans yet</h3>
          <p>Pick a crop and a sowing date. FarmOps checks the season, rotation, soil and budget, builds a timeline and sends it to your supervisor.</p>
          <button type="button" className="cp-btn cp-primary" onClick={() => navigate('/farmer/crop-plans/new')}>
            + Plan your first crop
          </button>
        </div>
      )}
      <div className="cp-list">
        {plans.items.map((p) => (
          <button key={p.id} type="button" className="cp-list-item" onClick={() => navigate(`/farmer/crop-plans/${p.id}`)}>
            <div className="cp-item-main">
              <div className="cp-crop-icon" aria-hidden="true">
                {cropIcon(p.refCropId || p.cropName)}
              </div>
              <div style={{ minWidth: 0 }}>
                <div className="cp-item-title">
                  {p.cropName} <span>· {p.season}</span>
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
              {p.warningCount > 0 && (
                <span className="cp-item-flag">
                  {p.warningCount} warning{p.warningCount === 1 ? '' : 's'}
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

      <section className="cp-card" style={{ marginTop: 24 }}>
        <h2>Crop history</h2>
        <ErrorBox message={history.status === 'error' ? history.error : null} onRetry={() => dispatch(fetchHistory())} />
        {history.status === 'loading' && <Loading />}
        {history.status === 'ready' && !history.items.length && <p className="cp-muted">No completed crops recorded yet. Finished crop plans appear here.</p>}
        {history.items.length > 0 && (
          <div className="cp-table-wrap">
            <table className="cp-table">
              <thead>
                <tr>
                  <th>Crop</th>
                  <th>Season</th>
                  <th>Sown</th>
                  <th>Harvested</th>
                  <th>Area</th>
                  <th>Actual cost</th>
                  <th>Yield</th>
                  <th>Record</th>
                </tr>
              </thead>
              <tbody>
                {history.items.map((h) => (
                  <tr key={h.id}>
                    <td>{h.cropName}</td>
                    <td>{h.season || '—'}</td>
                    <td>{formatDate(h.sowingDate)}</td>
                    <td>{formatDate(h.harvestDate)}</td>
                    <td>{h.area ?? '—'}</td>
                    <td>{money(h.actualCost)}</td>
                    <td>{h.actualYield !== null ? `${h.actualYield} ${h.yieldUnit || ''}` : '—'}</td>
                    <td>{h.source === 'legacy' ? 'Earlier crop' : 'Crop plan'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </PageShell>
  );
}
