// Supervisor → Reports → Select farmer → Crop Planning History.
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { ErrorBox, EventList, Loading, StatusBadge, VersionDiff } from './components';
import { money } from './labels';
import { formatDate, formatWindow } from './logic/sowing';
import { fetchFarmerReport, fetchSupervisedFarmers, reportActions, selectCropPlanning } from './slices';
import { useCropPlanningPage } from './useCropPlanningPage';
import './cropPlanning.css';

export default function CropPlanningHistoryReport({ supervisorId }) {
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => supervisorId && d(fetchSupervisedFarmers(supervisorId)), [supervisorId]);
  const { report, supervisedFarmers } = useSelector(selectCropPlanning);
  const data = report.data;

  useEffect(() => {
    if (report.farmerId) dispatch(fetchFarmerReport(report.farmerId));
  }, [dispatch, report.farmerId]);

  return (
    <section className="cp-embed cp-card" style={{ marginTop: 24 }}>
      <h2>Crop planning history</h2>
      <label className="cp-field" style={{ maxWidth: 360 }}>
        <span>Farmer</span>
        <select value={report.farmerId} onChange={(e) => dispatch(reportActions.selectFarmer(e.target.value))}>
          <option value="">{supervisedFarmers.status === 'loading' ? 'Loading…' : 'Select a farmer'}</option>
          {supervisedFarmers.items.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name || f.email || `Farmer ${f.id}`}
            </option>
          ))}
        </select>
      </label>
      {report.status === 'loading' && <Loading />}
      <ErrorBox message={report.error} onRetry={() => dispatch(fetchFarmerReport(report.farmerId))} />
      {data && (
        <>
          <h3 style={{ marginTop: 16 }}>Crop plans</h3>
          {!data.plans.length && <p className="cp-muted">No crop plans yet.</p>}
          {data.plans.map((p) => {
            const accepted = p.acceptedVersion;
            const original = p.originalVersion;
            return (
              <details key={p.id} className="cp-card" style={{ marginTop: 10 }}>
                <summary style={{ cursor: 'pointer' }}>
                  <strong>{p.cropName}</strong> · {p.season} · sown {formatDate(p.sowingDate)} · <StatusBadge status={p.status} />
                </summary>
                <div className="cp-grid" style={{ marginTop: 10 }}>
                  <div>
                    <div className="cp-muted">Season and sowing window</div>
                    {p.season}: {p.assessment?.window ? formatWindow(p.assessment.window.start, p.assessment.window.end) : 'no calendar window'}
                    <div className="cp-small">{p.assessment?.sowing?.message}</div>
                  </div>
                  <div>
                    <div className="cp-muted">Rotation</div>
                    {p.assessment?.rotation?.status || '—'}
                    {p.assessment?.rotation?.previous && <div className="cp-small">after {p.assessment.rotation.previous.cropName}</div>}
                  </div>
                  <div>
                    <div className="cp-muted">Budget / planned / actual</div>
                    {money(p.budget)} / {money(p.plannedCost)} / {money(p.actualCost)}
                  </div>
                  <div>
                    <div className="cp-muted">Progress · harvest · yield</div>
                    {p.progressPercent === null ? '—' : `${p.progressPercent}%`} · {formatDate(p.harvestDate)} · {p.actualYield !== null ? `${p.actualYield} ${p.yieldUnit || ''}` : '—'}
                  </div>
                </div>
                {(p.assessment?.warnings || []).filter((w) => w.level === 'warning').length > 0 && (
                  <ul className="cp-details">
                    {p.assessment.warnings
                      .filter((w) => w.level === 'warning')
                      .map((w) => (
                        <li key={w.code}>
                          {w.title}
                          {p.overrides?.[w.code] ? ` — farmer: “${p.overrides[w.code]}”` : ''}
                        </li>
                      ))}
                  </ul>
                )}
                {original && accepted && original.id !== accepted.id && <VersionDiff before={original} after={accepted} />}
                <p className="cp-small">
                  {p.versions.length} timeline version{p.versions.length === 1 ? '' : 's'} · dataset {p.datasetVersion}
                </p>
                <EventList events={p.events} />
                <button type="button" className="cp-link" onClick={() => navigate(`/supervisor/crop-plans/${p.id}`)}>
                  Open plan
                </button>
              </details>
            );
          })}

          <h3 style={{ marginTop: 16 }}>Soil test history</h3>
          {!data.soilTests.length ? (
            <p className="cp-check cp-check-unknown">Soil Nutrient Status Unknown</p>
          ) : (
            <div className="cp-table-wrap">
              <table className="cp-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Plot</th>
                    <th>pH</th>
                    <th>OC %</th>
                    <th>N</th>
                    <th>P</th>
                    <th>K</th>
                  </tr>
                </thead>
                <tbody>
                  {data.soilTests.map((t) => (
                    <tr key={t.id}>
                      <td>{formatDate(t.testedOn)}</td>
                      <td>{data.plots.find((pl) => pl.id === t.plotId)?.name || '—'}</td>
                      <td>{t.ph ?? '—'}</td>
                      <td>{t.organicCarbon ?? '—'}</td>
                      <td>{t.nitrogen ?? '—'}</td>
                      <td>{t.phosphorus ?? '—'}</td>
                      <td>{t.potassium ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <h3 style={{ marginTop: 16 }}>Crops grown</h3>
          {!data.history.length ? (
            <p className="cp-muted">No completed crops recorded.</p>
          ) : (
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
                  {data.history.map((h) => (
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
        </>
      )}
    </section>
  );
}
