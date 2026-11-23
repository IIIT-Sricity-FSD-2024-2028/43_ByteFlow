// The farmer's crop plans and their status.
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ErrorBox, Loading, PageShell, StatusBadge } from '../../../features/cropPlanning/components';
import { money } from '../../../features/cropPlanning/labels';
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import { fetchHistory, fetchPlans, selectCropPlanning } from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';

export default function FarmerCropPlans() {
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => {
    d(fetchPlans());
    d(fetchHistory());
  });
  const { plans, history } = useSelector(selectCropPlanning);

  return (
    <PageShell
      title="Crop plans"
      subtitle="Plan a crop, send it to your supervisor, and follow it through to harvest."
      backTo="/farmer/crops"
      actions={
        <button type="button" className="cp-btn cp-primary" onClick={() => navigate('/farmer/crop-plans/new')}>
          + Add crop
        </button>
      }
    >
      <ErrorBox message={plans.status === 'error' ? plans.error : null} onRetry={() => dispatch(fetchPlans())} />
      {plans.status === 'loading' && <Loading />}
      {plans.status === 'ready' && !plans.items.length && (
        <div className="cp-card cp-state">No crop plans yet. Use “Add crop” to plan your next crop.</div>
      )}
      <div className="cp-list">
        {plans.items.map((p) => (
          <button key={p.id} type="button" className="cp-list-item" onClick={() => navigate(`/farmer/crop-plans/${p.id}`)}>
            <div>
              <strong>{p.cropName}</strong> · {p.season}
              <div className="cp-muted">
                Sowing {formatDate(p.sowingDate)} · {p.area} {p.areaUnit} · budget {money(p.budget)}
                {p.warningCount ? ` · ${p.warningCount} warning${p.warningCount === 1 ? '' : 's'}` : ''}
              </div>
            </div>
            <StatusBadge status={p.status} />
          </button>
        ))}
      </div>

      <section className="cp-card" style={{ marginTop: 20 }}>
        <h2>Crop history</h2>
        {history.status === 'ready' && !history.items.length && <p className="cp-muted">No completed crops recorded yet.</p>}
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
