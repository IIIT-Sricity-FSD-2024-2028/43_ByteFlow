// Farmer dashboard: crop plans that need the farmer, and active ones in progress.
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { StatusBadge } from './components';
import { formatDate } from './logic/sowing';
import { fetchPlans, selectCropPlanning } from './slices';
import { useCropPlanningPage } from './useCropPlanningPage';
import './cropPlanning.css';

const SHOW = ['active', 'pending_farmer', 'changes_requested', 'draft'];

export default function ActiveCropPlansCard() {
  const navigate = useNavigate();
  useCropPlanningPage((d) => d(fetchPlans({ status: SHOW.join(',') })));
  const { plans } = useSelector(selectCropPlanning);
  if (plans.status !== 'ready' || !plans.items.length) return null;
  return (
    <section className="cp-embed cp-card" style={{ margin: '16px 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <h3 style={{ margin: 0 }}>Crop plans</h3>
        <button type="button" className="cp-link" onClick={() => navigate('/farmer/crop-plans')}>
          View all
        </button>
      </div>
      <div className="cp-list" style={{ marginTop: 10 }}>
        {plans.items.slice(0, 4).map((p) => (
          <button key={p.id} type="button" className="cp-list-item" onClick={() => navigate(`/farmer/crop-plans/${p.id}`)}>
            <div>
              <strong>{p.cropName}</strong> · {p.season}
              <div className="cp-muted">
                Sowing {formatDate(p.sowingDate)}
                {p.plannedHarvest ? ` · harvest by ${formatDate(p.plannedHarvest)}` : ''}
              </div>
            </div>
            <StatusBadge status={p.status} />
          </button>
        ))}
      </div>
    </section>
  );
}
