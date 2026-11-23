// Add Crop: the farmer enters crop, area, budget and sowing date; the system works out the rest.
import { useEffect, useMemo } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AssessmentSummary,
  ErrorBox,
  Loading,
  PageShell,
  TimelineTable,
  WarningList,
} from '../../../features/cropPlanning/components';
import { money } from '../../../features/cropPlanning/labels';
import { checkSowingDate, todayIst, validateSowingDate, addDays } from '../../../features/cropPlanning/logic/sowing';
import {
  createPlan,
  fetchPlanDetail,
  fetchPlots,
  fetchRefCrops,
  runAssessment,
  runPreview,
  runRecommendations,
  selectCropPlanning,
  uiActions,
  updatePlan,
  wizardActions,
  wizardPayload,
} from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';

const STEPS = ['Crop and farm', 'Season and sowing date', 'Checks', 'Timeline preview'];
const MIN_REASON = 5;

export default function CropPlanWizard() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => {
    d(fetchRefCrops());
    d(fetchPlots());
    if (planId) d(fetchPlanDetail(planId));
    else d(wizardActions.startWizard());
  }, [planId]);
  const cp = useSelector(selectCropPlanning);
  const { form, overrides, assessment, recommendations, preview } = cp.wizard;
  const crops = cp.refCrops.items;
  const plots = cp.plots.items;
  const editing = cp.plans.current && String(cp.plans.current.id) === String(planId) ? cp.plans.current : null;
  const { step, search, busy: saving, error: saveError, notice: formError } = cp.ui;
  const setUi = (patch) => dispatch(uiActions.setUi(patch));
  const setStep = (value) => setUi({ step: value });
  const setSearch = (value) => setUi({ search: value });
  const setSaving = (value) => setUi({ busy: value });
  const setSaveError = (value) => setUi({ error: value });
  const setFormError = (value) => setUi({ notice: value });

  // Editing a plan the supervisor sent back: start from its saved values.
  useEffect(() => {
    if (planId && editing && cp.wizard.planId !== editing.id) {
      dispatch(
        wizardActions.startWizard({
          planId: editing.id,
          form: {
            cropId: editing.refCropId,
            plotId: String(editing.plotId),
            area: String(editing.area),
            budget: String(editing.budget),
            sowingDate: editing.sowingDate,
            season: editing.season,
            variety: editing.variety || '',
          },
          overrides: editing.overrides || {},
        }),
      );
    }
  }, [planId, editing, cp.wizard.planId, dispatch]);

  // The default plot is chosen for the farmer.
  useEffect(() => {
    if (!form.plotId && plots.length) dispatch(wizardActions.setField({ name: 'plotId', value: String(plots[0].id) }));
  }, [form.plotId, plots, dispatch]);

  // Re-check whenever an input changes (short pause while typing).
  useEffect(() => {
    if (!form.cropId) return undefined;
    const timer = setTimeout(() => dispatch(runAssessment(form)), 350);
    return () => clearTimeout(timer);
  }, [dispatch, form]);

  const set = (name) => (e) => dispatch(wizardActions.setField({ name, value: e.target.value }));
  const data = assessment.data;
  const plot = plots.find((p) => String(p.id) === String(form.plotId));
  const selectedCrop = crops.find((c) => c.id === form.cropId);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return crops;
    return crops.filter((c) => c.name.toLowerCase().includes(q) || (c.aliases || []).some((a) => a.toLowerCase().includes(q)));
  }, [crops, search]);

  // Instant date feedback in the browser; the backend checks again.
  const seasonOption = data?.seasons?.options?.find((o) => o.season === form.season);
  const localCheck = form.sowingDate
    ? checkSowingDate(form.sowingDate, seasonOption ? seasonOption.windows.map((w) => ({ start: w.start, end: w.end })) : [])
    : null;

  const needReason = (data?.warnings || []).filter((w) => w.requiresReason);
  const missingReasons = needReason.filter((w) => (overrides[w.code] || '').trim().length < MIN_REASON);

  function validateInputs() {
    if (!form.cropId) return 'Choose a crop.';
    if (!(Number(form.area) > 0)) return 'Enter the cultivation area.';
    if (plot?.area && Number(form.area) > Number(plot.area)) return `The plot "${plot.name}" is only ${plot.area} ${plot.areaUnit}.`;
    if (form.budget === '' || !(Number(form.budget) >= 0)) return 'Enter your available budget.';
    const dateError = validateSowingDate(form.sowingDate);
    if (dateError) return dateError;
    if (!form.season) return 'Choose a season.';
    return null;
  }

  function goTo(next) {
    if (next >= 2) {
      const problem = validateInputs();
      if (problem) {
        setFormError(problem);
        setStep(problem.includes('season') || problem.includes('sowing') ? 1 : 0);
        return;
      }
    }
    setFormError(null);
    if (next === 3) dispatch(runPreview(form));
    setStep(next);
  }

  async function save(submit) {
    const problem = validateInputs();
    if (problem) return setFormError(problem);
    if (submit && missingReasons.length) {
      setStep(2);
      return setFormError(`Give a reason for: ${missingReasons.map((w) => w.title).join('; ')}.`);
    }
    setSaving(true);
    setSaveError(null);
    try {
      const body = { ...wizardPayload(form), overrides, submit };
      const id = cp.wizard.planId
        ? await dispatch(updatePlan({ id: cp.wizard.planId, ...body })).unwrap()
        : await dispatch(createPlan(body)).unwrap();
      navigate(`/farmer/crop-plans/${id}`);
    } catch (err) {
      setSaveError(typeof err === 'string' ? err : err?.message || 'Could not save the plan.');
    } finally {
      setSaving(false);
    }
  }

  if (planId && !editing) {
    return (
      <PageShell title="Edit crop plan" backTo="/farmer/crop-plans">
        {cp.planUi.status === 'error' ? <ErrorBox message={cp.planUi.error} /> : <Loading />}
      </PageShell>
    );
  }

  return (
    <PageShell
      title={cp.wizard.planId ? 'Edit crop plan' : 'Add crop'}
      subtitle="Enter the crop, area, budget and sowing date. Season, sowing window, rotation, soil and budget checks are worked out for your farm."
      backTo={cp.wizard.planId ? `/farmer/crop-plans/${cp.wizard.planId}` : '/farmer/crop-plans'}
    >
      <nav className="cp-steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <button key={label} type="button" className={`cp-step ${i === step ? 'is-active' : ''}`} onClick={() => goTo(i)}>
            {i + 1}. {label}
          </button>
        ))}
      </nav>
      <ErrorBox message={formError} />

      <div className="cp-two">
        <div>
          {step === 0 && (
            <section className="cp-card">
              <h2>Crop and farm</h2>
              <div className="cp-form-grid">
                <label className="cp-field">
                  <span>Search crops</span>
                  <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="e.g. paddy, ragi, tomato" />
                </label>
                <label className="cp-field">
                  <span>Crop *</span>
                  <select value={form.cropId} onChange={set('cropId')}>
                    <option value="">{cp.refCrops.status === 'loading' ? 'Loading…' : 'Choose a crop'}</option>
                    {filtered.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                        {c.aliases?.length ? ` (${c.aliases.slice(0, 2).join(', ')})` : ''}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="cp-field">
                  <span>Plot</span>
                  <select value={form.plotId} onChange={set('plotId')}>
                    {plots.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                        {p.area ? ` · ${p.area} ${p.areaUnit}` : ''}
                      </option>
                    ))}
                  </select>
                  <span className="cp-hint">Plots and soil tests are in Profile → Farm plots & soil tests.</span>
                </label>
                <label className="cp-field">
                  <span>Cultivation area ({plot?.areaUnit || 'Acres'}) *</span>
                  <input type="number" min="0" step="0.1" value={form.area} onChange={set('area')} />
                </label>
                <label className="cp-field">
                  <span>Available budget (₹) *</span>
                  <input type="number" min="0" step="100" value={form.budget} onChange={set('budget')} />
                </label>
                <label className="cp-field">
                  <span>Variety (optional)</span>
                  <input value={form.variety} onChange={set('variety')} maxLength={120} />
                </label>
              </div>
              {selectedCrop && (
                <p className="cp-muted" style={{ marginTop: 12 }}>
                  {selectedCrop.name}: {selectedCrop.family || 'family unknown'}
                  {selectedCrop.durationMin ? ` · ${selectedCrop.durationMin}–${selectedCrop.durationMax} days (FAO)` : ''}
                  {selectedCrop.notes ? ` · ${selectedCrop.notes}` : ''}
                </p>
              )}
              <div className="cp-actions">
                <button type="button" className="cp-btn cp-primary" onClick={() => goTo(1)} disabled={!form.cropId}>
                  Next
                </button>
              </div>
            </section>
          )}

          {step === 1 && (
            <section className="cp-card">
              <h2>Season and sowing date</h2>
              {assessment.status === 'loading' && !data && <Loading text="Finding seasons for your farm…" />}
              <ErrorBox message={assessment.error} />
              {data && (
                <>
                  <p className="cp-muted">
                    {data.place?.district ? `${data.place.district}, ` : ''}
                    {data.place?.state || 'No location in your profile'} ·{' '}
                    {data.seasons.level === 'none' ? 'no regional calendar' : `${data.seasons.level}-level calendar`}
                  </p>
                  {data.seasons.note && <p className="cp-check cp-check-caution">{data.seasons.note}</p>}
                  <div className="cp-form-grid">
                    <label className="cp-field">
                      <span>Season *</span>
                      {data.seasons.locked ? (
                        <input readOnly value={data.seasons.options[0].season} aria-readonly="true" />
                      ) : data.seasons.options.length ? (
                        <select value={form.season} onChange={set('season')}>
                          <option value="">Choose a season</option>
                          {data.seasons.options.map((o) => (
                            <option key={o.season} value={o.season}>
                              {o.season} ({o.windows.map((w) => w.label).join(' or ')})
                            </option>
                          ))}
                        </select>
                      ) : (
                        <select value={form.season} onChange={set('season')}>
                          <option value="">Choose a season (unverified)</option>
                          {data.seasons.unverifiedChoices.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      )}
                      {data.seasons.locked && <span className="cp-hint">Only one season applies to your area, so it is set for you.</span>}
                    </label>
                    <label className="cp-field">
                      <span>Intended sowing date *</span>
                      <input type="date" min={todayIst()} max={addDays(todayIst(), 365)} value={form.sowingDate} onChange={set('sowingDate')} />
                    </label>
                  </div>
                  {seasonOption && (
                    <div style={{ marginTop: 12 }}>
                      {seasonOption.windows.map((w) => (
                        <p key={`${w.start}${w.end}`} className="cp-muted">
                          Recommended sowing: <strong>{w.label}</strong>
                          {w.durationText ? ` · duration ${w.durationText}` : ''}
                          {w.waterRegime ? ` · ${w.waterRegime}` : ''}
                          {w.note ? ` · ${w.note}` : ''}
                        </p>
                      ))}
                    </div>
                  )}
                  {localCheck && <p className={`cp-check cp-check-${localCheck.status}`}>{localCheck.message}</p>}
                  {data.sowing?.risks?.length > 0 && (
                    <ul className="cp-details">
                      {data.sowing.risks.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  )}
                </>
              )}
              <div className="cp-actions">
                <button type="button" className="cp-btn" onClick={() => setStep(0)}>
                  Back
                </button>
                <button type="button" className="cp-btn cp-primary" onClick={() => goTo(2)}>
                  Next
                </button>
              </div>
            </section>
          )}

          {step === 2 && (
            <>
              {assessment.status === 'loading' && <Loading text="Checking…" />}
              <ErrorBox message={assessment.error} />
              {data && (
                <>
                  <AssessmentSummary assessment={data} />
                  <section className="cp-card">
                    <h2>Warnings</h2>
                    <WarningList
                      warnings={data.warnings}
                      reasons={overrides}
                      onReason={(code, reason) => dispatch(wizardActions.setOverride({ code, reason }))}
                    />
                    {data.alternatives?.length > 0 && (
                      <p className="cp-muted" style={{ marginTop: 10 }}>
                        Other crops with a calendar for your area and a different family:{' '}
                        {data.alternatives.map((a, i) => (
                          <span key={a.id}>
                            {i > 0 && ', '}
                            <button type="button" className="cp-link" onClick={() => dispatch(wizardActions.setField({ name: 'cropId', value: a.id }))}>
                              {a.name}
                            </button>
                          </span>
                        ))}
                      </p>
                    )}
                    {data.needsVerification && (
                      <p className="cp-check cp-check-caution" style={{ marginTop: 10 }}>
                        Your supervisor will verify this plan: {data.verificationReasons.join(' ')}
                      </p>
                    )}
                  </section>
                </>
              )}
              <div className="cp-actions">
                <button type="button" className="cp-btn" onClick={() => setStep(1)}>
                  Back
                </button>
                <button type="button" className="cp-btn cp-primary" onClick={() => goTo(3)}>
                  Build timeline
                </button>
              </div>
            </>
          )}

          {step === 3 && (
            <section className="cp-card">
              <h2>Timeline preview</h2>
              {preview.status === 'loading' && <Loading text="Building the timeline…" />}
              <ErrorBox message={preview.error} onRetry={() => dispatch(runPreview(form))} />
              {preview.data && (
                <>
                  <p className="cp-muted">{preview.data.timeline.basis}</p>
                  <p>
                    Expected harvest:{' '}
                    <strong>
                      {preview.data.timeline.harvestStart
                        ? `${preview.data.timeline.harvestStart} to ${preview.data.timeline.harvestEnd}`
                        : 'set by your supervisor'}
                    </strong>
                  </p>
                  <TimelineTable activities={preview.data.timeline.activities} />
                  <WarningList warnings={preview.data.assessment.warnings.filter((w) => w.level === 'warning')} />
                </>
              )}
              <ErrorBox message={saveError} />
              <div className="cp-actions">
                <button type="button" className="cp-btn" onClick={() => setStep(2)} disabled={saving}>
                  Back
                </button>
                <button type="button" className="cp-btn" onClick={() => save(false)} disabled={saving}>
                  Save draft
                </button>
                <button type="button" className="cp-btn cp-primary" onClick={() => save(true)} disabled={saving || preview.status !== 'ready'}>
                  {saving ? 'Saving…' : 'Submit to supervisor'}
                </button>
              </div>
            </section>
          )}
        </div>

        <aside>
          <section className="cp-card">
            <h2>Suggested crops</h2>
            <p className="cp-muted">Based on your location, plot, past crops and the date you enter.</p>
            <button type="button" className="cp-btn" onClick={() => dispatch(runRecommendations(form))} disabled={recommendations.status === 'loading'}>
              {recommendations.status === 'loading' ? 'Checking…' : 'Suggest crops'}
            </button>
            <ErrorBox message={recommendations.error} />
            {recommendations.data && (
              <div style={{ marginTop: 12 }}>
                {recommendations.data.note && <p className="cp-check cp-check-caution">{recommendations.data.note}</p>}
                {recommendations.data.recommendations.map((r) => (
                  <div key={r.crop.id} className="cp-rec">
                    <h4>{r.crop.name}</h4>
                    <div>
                      <strong>{r.score}</strong> · {r.season}: {r.window?.label}
                    </div>
                    <ul>
                      {r.checks.map((c) => (
                        <li key={c.key} className={`cp-${c.result}`}>
                          {c.label}: {c.detail}
                        </li>
                      ))}
                    </ul>
                    <div className="cp-small">
                      Water {r.waterNeed || 'no data'} · Duration {r.duration || 'no data'} · Cost {r.estimatedCost !== null ? money(r.estimatedCost) : 'no data'} · Yield: no
                      sourced data
                    </div>
                    <button
                      type="button"
                      className="cp-link"
                      onClick={() => {
                        dispatch(wizardActions.setField({ name: 'cropId', value: r.crop.id }));
                        setStep(0);
                      }}
                    >
                      Use {r.crop.name}
                    </button>
                  </div>
                ))}
                <p className="cp-small">{recommendations.data.basis}</p>
              </div>
            )}
          </section>
        </aside>
      </div>
    </PageShell>
  );
}
