// Profile → Farm plots & soil tests. Each plot keeps its own soil-test history.
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { ErrorBox, Loading } from './components';
import { AREA_UNITS } from './labels';
import { formatDate, todayIst } from './logic/sowing';
import {
  createPlot,
  createSoilTest,
  deletePlot,
  deleteSoilTest,
  fetchPlots,
  fetchSoilTests,
  selectCropPlanning,
  uiActions,
  updatePlot,
} from './slices';
import { useCropPlanningPage } from './useCropPlanningPage';
import './cropPlanning.css';

const IRRIGATION = ['Canal', 'Borewell', 'Well', 'Rain-fed', 'Drip Irrigation', 'Pond / Tank', 'Other'];
const SOIL = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loamy', 'Peaty'];
const VALUES = [
  ['ph', 'pH', 'pH', '0.1'],
  ['organicCarbon', 'Organic carbon', '%', '0.01'],
  ['nitrogen', 'Available N', 'kg/ha', '1'],
  ['phosphorus', 'Available P', 'kg/ha', '0.1'],
  ['potassium', 'Available K', 'kg/ha', '1'],
];

export default function PlotsSoilCard() {
  const dispatch = useCropPlanningPage((d) => d(fetchPlots()));
  const { plots, soilTests, ui } = useSelector(selectCropPlanning);
  const plotId = ui.plotId ?? plots.items[0]?.id ?? null;
  const plot = plots.items.find((p) => p.id === plotId);
  const setUi = (patch) => dispatch(uiActions.setUi(patch));

  useEffect(() => {
    if (plotId) dispatch(fetchSoilTests(plotId));
  }, [dispatch, plotId]);

  async function run(thunk, notice, after) {
    setUi({ busy: true, error: null, notice: null });
    try {
      await dispatch(thunk).unwrap();
      setUi({ busy: false, dialog: null, notice, ...(after || {}) });
    } catch (err) {
      setUi({ busy: false, error: typeof err === 'string' ? err : err?.message });
    }
  }

  function savePlot(e, existing) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = {
      name: fd.get('name'),
      area: fd.get('area') === '' ? null : Number(fd.get('area')),
      areaUnit: fd.get('areaUnit'),
      soilType: fd.get('soilType') || null,
      irrigation: fd.get('irrigation') || null,
    };
    if (!String(body.name || '').trim()) return setUi({ error: 'Give the plot a name.' });
    if (body.area !== null && !(body.area > 0)) return setUi({ error: 'Area must be greater than 0.' });
    return run(existing ? updatePlot({ id: existing.id, ...body }) : createPlot(body), existing ? 'Plot updated.' : 'Plot added.');
  }

  function saveTest(e) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const body = { plotId, testedOn: fd.get('testedOn'), lab: fd.get('lab') || null, method: fd.get('method') || null, units: {}, micronutrients: {} };
    let any = false;
    for (const [key] of VALUES) {
      const raw = fd.get(key);
      body[key] = raw === '' ? null : Number(raw);
      if (raw !== '') any = true;
      body.units[key] = fd.get(`${key}Unit`);
    }
    for (const m of ['Zn', 'Fe', 'Cu', 'Mn', 'B', 'S']) if (fd.get(m) !== '') body.micronutrients[m] = Number(fd.get(m));
    if (!body.testedOn) return setUi({ error: 'Enter the soil test date.' });
    if (!any) return setUi({ error: 'Enter at least one value from the soil test report.' });
    if (body.ph !== null && (body.ph < 0 || body.ph > 14)) return setUi({ error: 'pH must be between 0 and 14.' });
    return run(createSoilTest(body), 'Soil test saved.');
  }

  const editingPlot = typeof ui.dialog === 'string' && ui.dialog.startsWith('plot-') ? plots.items.find((p) => `plot-${p.id}` === ui.dialog) : null;
  const deletingPlot = typeof ui.dialog === 'string' && ui.dialog.startsWith('delete-plot-') ? plots.items.find((p) => `delete-plot-${p.id}` === ui.dialog) : null;
  const deletingTest = typeof ui.dialog === 'string' && ui.dialog.startsWith('delete-test-') ? soilTests.items.find((t) => `delete-test-${t.id}` === ui.dialog) : null;

  return (
    <div className="settings-card cp-embed">
      <div className="farm-card-header">
        <h3 className="card-title">🌱 Farm plots & soil tests</h3>
      </div>
      <p className="cp-muted">Crop planning uses each plot's soil, irrigation, latest soil test and crop history.</p>
      {ui.notice && <div className="cp-success">{ui.notice}</div>}
      <ErrorBox message={ui.error || (plots.status === 'error' ? plots.error : null)} onRetry={plots.status === 'error' ? () => dispatch(fetchPlots()) : undefined} />
      {plots.status === 'loading' && <Loading />}

      <div className="cp-list" style={{ margin: '10px 0' }}>
        {plots.items.map((p) => (
          <div key={p.id} className="cp-list-item" style={{ cursor: 'default', borderColor: p.id === plotId ? '#16a34a' : undefined }}>
            <div>
              <strong>{p.name}</strong> {p.isDefault && <span className="cp-tag cp-tone-info">main</span>}
              <div className="cp-muted">
                {p.area ? `${p.area} ${p.areaUnit}` : 'area not set'} · soil {p.soilType || 'not set'} · {p.irrigation || 'irrigation not set'}
              </div>
            </div>
            <div className="cp-header-actions">
              <button type="button" className="cp-btn" onClick={() => setUi({ plotId: p.id })}>
                Soil tests
              </button>
              <button type="button" className="cp-btn" onClick={() => setUi({ dialog: `plot-${p.id}`, error: null })}>
                Edit
              </button>
              {!p.isDefault && (
                <button
                  type="button"
                  className="cp-btn cp-danger"
                  disabled={ui.busy}
                  onClick={() => setUi({ dialog: `delete-plot-${p.id}`, error: null })}
                >
                  Delete
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
      <button type="button" className="cp-btn" onClick={() => setUi({ dialog: 'plot-new', error: null })}>
        + Add plot
      </button>

      {(ui.dialog === 'plot-new' || editingPlot) && (
        <form className="cp-card" style={{ marginTop: 12 }} onSubmit={(e) => savePlot(e, editingPlot)} key={ui.dialog}>
          <h3>{editingPlot ? `Edit ${editingPlot.name}` : 'New plot'}</h3>
          <div className="cp-form-grid">
            <label className="cp-field">
              <span>Name *</span>
              <input name="name" defaultValue={editingPlot?.name || ''} maxLength={80} required />
            </label>
            <label className="cp-field">
              <span>Area</span>
              <input name="area" type="number" min="0" step="0.01" defaultValue={editingPlot?.area ?? ''} />
            </label>
            <label className="cp-field">
              <span>Unit</span>
              <select name="areaUnit" defaultValue={editingPlot?.areaUnit || 'Acres'}>
                {AREA_UNITS.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            </label>
            <label className="cp-field">
              <span>Soil type</span>
              <select name="soilType" defaultValue={editingPlot?.soilType || ''}>
                <option value="">Not set</option>
                {SOIL.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
            <label className="cp-field">
              <span>Irrigation</span>
              <select name="irrigation" defaultValue={editingPlot?.irrigation || ''}>
                <option value="">Not set</option>
                {IRRIGATION.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="cp-actions">
            <button type="button" className="cp-btn" onClick={() => setUi({ dialog: null })}>
              Cancel
            </button>
            <button type="submit" className="cp-btn cp-primary" disabled={ui.busy}>
              Save plot
            </button>
          </div>
        </form>
      )}

      {plot && (
        <div className="cp-card" style={{ marginTop: 12 }}>
          <h3>Soil tests · {plot.name}</h3>
          <ErrorBox message={soilTests.status === 'error' ? soilTests.error : null} onRetry={() => dispatch(fetchSoilTests(plot.id))} />
          {soilTests.status === 'ready' && !soilTests.items.length && <p className="cp-check cp-check-unknown">Soil Nutrient Status Unknown — no soil test recorded.</p>}
          {soilTests.items.length > 0 && (
            <div className="cp-table-wrap">
              <table className="cp-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    {VALUES.map(([key, label]) => (
                      <th key={key}>{label}</th>
                    ))}
                    <th>Lab</th>
                    <th aria-label="Delete" />
                  </tr>
                </thead>
                <tbody>
                  {soilTests.items.map((t, i) => (
                    <tr key={t.id}>
                      <td>
                        {formatDate(t.testedOn)} {i === 0 && <span className="cp-tag cp-tone-good">latest</span>}
                      </td>
                      {VALUES.map(([key, , unit]) => (
                        <td key={key}>{t[key] === null ? '—' : `${t[key]} ${t.units?.[key] || unit}`}</td>
                      ))}
                      <td>{t.lab || '—'}</td>
                      <td>
                        <button type="button" className="cp-link cp-danger" onClick={() => setUi({ dialog: `delete-test-${t.id}`, error: null })}>
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {ui.dialog !== 'test-new' ? (
            <button type="button" className="cp-btn" style={{ marginTop: 10 }} onClick={() => setUi({ dialog: 'test-new', error: null })}>
              + Add soil test
            </button>
          ) : (
            <form onSubmit={saveTest} style={{ marginTop: 12 }}>
              <div className="cp-form-grid">
                <label className="cp-field">
                  <span>Test date *</span>
                  <input name="testedOn" type="date" max={todayIst()} required />
                </label>
                <label className="cp-field">
                  <span>Laboratory</span>
                  <input name="lab" maxLength={120} />
                </label>
                <label className="cp-field">
                  <span>Method</span>
                  <input name="method" maxLength={120} placeholder="e.g. Soil Health Card lab" />
                </label>
                {VALUES.map(([key, label, unit, step]) => (
                  <label key={key} className="cp-field">
                    <span>{label}</span>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <input name={key} type="number" min="0" step={step} />
                      <select name={`${key}Unit`} defaultValue={unit} style={{ width: 90 }}>
                        <option>{unit}</option>
                        {unit === 'kg/ha' && <option>mg/kg</option>}
                      </select>
                    </div>
                  </label>
                ))}
              </div>
              <details style={{ marginTop: 8 }}>
                <summary className="cp-muted">Micronutrients (optional, ppm)</summary>
                <div className="cp-form-grid" style={{ marginTop: 8 }}>
                  {['Zn', 'Fe', 'Cu', 'Mn', 'B', 'S'].map((m) => (
                    <label key={m} className="cp-field">
                      <span>{m}</span>
                      <input name={m} type="number" min="0" step="0.01" />
                    </label>
                  ))}
                </div>
              </details>
              <div className="cp-actions">
                <button type="button" className="cp-btn" onClick={() => setUi({ dialog: null })}>
                  Cancel
                </button>
                <button type="submit" className="cp-btn cp-primary" disabled={ui.busy}>
                  Save soil test
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {(deletingPlot || deletingTest) && (
        <div className="cp-modal-backdrop" role="dialog" aria-modal="true" aria-label={deletingPlot ? `Delete plot "${deletingPlot.name}"?` : 'Delete this soil test?'}>
          <div className="cp-modal">
            <h3>{deletingPlot ? `Delete plot "${deletingPlot.name}"?` : 'Delete this soil test?'}</h3>
            <p className="cp-muted">
              {deletingPlot
                ? 'This plot and its soil test history will be removed.'
                : 'This soil test record will be permanently removed.'}
            </p>
            <div className="cp-actions">
              <button type="button" className="cp-btn" disabled={ui.busy} onClick={() => setUi({ dialog: null })}>
                Cancel
              </button>
              <button
                type="button"
                className="cp-btn cp-danger"
                disabled={ui.busy}
                onClick={() =>
                  deletingPlot
                    ? run(deletePlot(deletingPlot.id), 'Plot deleted.', { plotId: null })
                    : run(deleteSoilTest(deletingTest.id), 'Soil test deleted.')
                }
              >
                {ui.busy ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
