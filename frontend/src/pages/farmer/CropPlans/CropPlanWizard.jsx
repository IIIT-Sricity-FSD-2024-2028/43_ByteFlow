// Add Crop: the farmer enters crop, area, budget and sowing date; the system works out the rest.
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AssessmentSummary,
  CropPicker,
  ErrorBox,
  Loading,
  PageShell,
  SoilAdvice,
  SowingCalendar,
  TimelineTable,
  WarningList,
} from '../../../features/cropPlanning/components';
import { cropIcon, money } from '../../../features/cropPlanning/labels';
import { addDays, formatDate, nextOccurrence, seasonForDate, todayIst, validateSowingDate } from '../../../features/cropPlanning/logic/sowing';
import {
  createPlan,
  fetchLand,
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

const STEPS = ['Crop and sowing', 'Checks', 'Timeline preview'];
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
  const { step, search, pickerOpen, pickerIndex, calendarMonth, busy: saving, error: saveError, notice: formError } = cp.ui;
  const setUi = (patch) => dispatch(uiActions.setUi(patch));
  const setStep = (value) => setUi({ step: value });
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

  // The land is read in the chosen plot's unit, the unit the area field works in,
  // and re-read when the plot changes (plots may use different units).
  const plotUnit = plots.find((p) => String(p.id) === String(form.plotId))?.areaUnit;
  useEffect(() => {
    if (plots.length) dispatch(fetchLand({ planId: planId || undefined, unit: plotUnit }));
  }, [dispatch, form.plotId, planId, plotUnit, plots.length]);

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

  // The land check: every live crop of the farmer shares the registered landholding,
  // so what is entered here must fit in what the other crops have left free.
  // The server already leaves this plan's own area out while a plan is edited.
  const land = cp.land.data;
  const landFigures = (data?.land && data.crop?.id === form.cropId ? data.land : null) || land;
  const landUnit = landFigures?.unit || plot?.areaUnit || 'Acres';
  const availableLand = landFigures ? Number(landFigures.remaining ?? 0) : null;
  const exceedsLand = availableLand !== null && Number(form.area) > availableLand;
  const exceedsPlotArea = Boolean(plot?.area && Number(form.area) > Number(plot.area));
  const exceedsArea = exceedsPlotArea || exceedsLand;

  // The season comes from the sowing date (crop calendar). Instant feedback in
  // the browser; the backend works it out again on every check and on save.
  const calendar = data?.seasons?.options || [];
  const hasCalendar = calendar.length > 0;
  const pick = form.sowingDate && hasCalendar
    ? seasonForDate(
        form.sowingDate,
        calendar.map((o) => ({ season: o.season, windows: o.windows.map((w) => ({ start: w.start, end: w.end })) })),
        form.season,
      )
    : null;
  const wrongDate = pick && (pick.check.status === 'early' || pick.check.status === 'late');

  // Season: auto-detected as the crop's season whose sowing window is open now
  // or opens next (crop calendar). The date picker allows only that window.
  // Each season's upcoming window (from today) is worked out here, so only
  // that one occurrence (this year's or next year's) can be chosen.
  const today = todayIst();
  const calendarFor = (data?.crop?.id === form.cropId ? calendar : []).map((o) => ({
    ...o,
    next: nextOccurrence(today, o.windows.map((w) => ({ start: w.start, end: w.end }))),
  }));
  const seasonOption = calendarFor.find((o) => o.season === form.season && o.next) || null;
  const autoSeason = calendarFor.filter((o) => o.next).sort((a, b) => a.next.start.localeCompare(b.next.start))[0] || null;
  const autoName = autoSeason?.season;
  const autoStart = autoSeason?.next.start;
  const autoEnd = autoSeason?.next.end;
  const seasonSet = Boolean(seasonOption);
  useEffect(() => {
    if (!autoName || seasonSet) return;
    dispatch(wizardActions.setField({ name: 'season', value: autoName }));
    if (!form.sowingDate || form.sowingDate < autoStart || form.sowingDate > autoEnd) {
      dispatch(wizardActions.setField({ name: 'sowingDate', value: autoStart }));
    }
    setUi({ calendarMonth: null });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoName, autoStart, autoEnd, seasonSet, form.sowingDate, dispatch]);

  const chooseCrop = (id) => {
    if (id === form.cropId) return;
    setUi({ calendarMonth: null });
    dispatch(wizardActions.setField({ name: 'cropId', value: id }));
    dispatch(wizardActions.setField({ name: 'season', value: '' }));
    dispatch(wizardActions.setField({ name: 'sowingDate', value: '' }));
  };
  const chooseSeason = (season) => {
    const option = calendarFor.find((o) => o.season === season);
    dispatch(wizardActions.setField({ name: 'season', value: season }));
    if (option?.next) dispatch(wizardActions.setField({ name: 'sowingDate', value: option.next.start }));
    setUi({ calendarMonth: null });
  };
  // Crops without a calendar (imported ones) can be sown any day in the next year.
  const calendarLoaded = data?.crop?.id === form.cropId;
  const noCalendar = calendarLoaded && !calendarFor.length;
  const dateMin = seasonOption?.next?.start || (noCalendar ? today : null);
  const dateMax = seasonOption?.next?.end || (noCalendar ? addDays(today, 365) : null);

  const needReason = (data?.warnings || []).filter((w) => w.requiresReason);
  const missingReasons = needReason.filter((w) => (overrides[w.code] || '').trim().length < MIN_REASON);

  function validateInputs() {
    if (!form.cropId) return 'Choose a crop.';
    if (!(Number(form.area) > 0)) return 'Enter the cultivation area.';
    if (exceedsPlotArea) return `The plot "${plot.name}" is only ${plot.area} ${plot.areaUnit}.`;
    if (exceedsLand) {
      return `Your land is ${landFigures.total} ${landUnit} and only ${availableLand} ${landUnit} is still free. Enter ${availableLand} ${landUnit} or less for this crop.`;
    }
    if (form.budget === '' || !(Number(form.budget) >= 0)) return 'Enter your available budget.';
    const dateError = validateSowingDate(form.sowingDate);
    if (dateError) return dateError;
    if (data && !hasCalendar && !form.season) return 'This crop has no sowing calendar: choose a season.';
    return null;
  }

  function goTo(next) {
    if (next >= 1) {
      const problem = validateInputs();
      if (problem) {
        setFormError(problem);
        setStep(0);
        return;
      }
    }
    setFormError(null);
    if (next === 2) dispatch(runPreview(form));
    setStep(next);
  }

  async function save(submit) {
    const problem = validateInputs();
    if (problem) return setFormError(problem);
    if (submit && missingReasons.length) {
      setStep(1);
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
      icon={selectedCrop ? cropIcon(selectedCrop.id) : '🌱'}
      subtitle="Choose the crop and area. The season and sowing window come from the crop calendar; soil, rotation, water and budget are checked for your farm."
      backTo={cp.wizard.planId ? `/farmer/crop-plans/${cp.wizard.planId}` : '/farmer/crop-plans'}
    >
      <nav className="cp-steps" aria-label="Steps">
        {STEPS.map((label, i) => (
          <button
            key={label}
            type="button"
            className={`cp-step ${i === step ? 'is-active' : ''} ${i < step ? 'is-done' : ''}`}
            aria-current={i === step ? 'step' : undefined}
            onClick={() => goTo(i)}
          >
            <span className="cp-step-num">{i < step ? '✓' : i + 1}</span>
            {label}
          </button>
        ))}
      </nav>
      <ErrorBox message={formError} />

      <div className="cp-two">
        <div>
          {step === 0 && (
            <section className="cp-card">
              <h2>Crop and sowing</h2>
              <div className="cp-form-grid">
                <div className="cp-field" style={{ gridColumn: '1 / -1' }}>
                  <span>Crop name *</span>
                  <CropPicker
                    crops={crops}
                    value={form.cropId}
                    onChange={chooseCrop}
                    query={search}
                    open={pickerOpen}
                    index={pickerIndex}
                    setUi={setUi}
                    loading={cp.refCrops.status === 'loading'}
                  />
                  {selectedCrop && (
                    <span className="cp-hint">
                      {selectedCrop.family || 'family unknown'}
                      {selectedCrop.nitrogenFixing ? ' · legume (fixes nitrogen)' : ''}
                      {selectedCrop.durationMin ? ` · ${selectedCrop.durationMin}–${selectedCrop.durationMax} days (FAO)` : ''}
                    </span>
                  )}
                </div>
                <label className="cp-field">
                  <span>Cultivation area ({plot?.areaUnit || 'Acres'}) *</span>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={form.area}
                    onChange={set('area')}
                    placeholder={availableLand !== null ? `up to ${availableLand}` : plot?.area ? `up to ${plot.area}` : ''}
                    aria-invalid={exceedsArea}
                    aria-describedby={exceedsArea ? 'cultivation-area-warning' : undefined}
                  />
                  {landFigures && (
                    <span className="cp-hint" id="cultivation-land-budget">
                      Your land: <b>{landFigures.total} {landUnit}</b> registered · <b>{landFigures.allocated} {landUnit}</b> used by
                      your crops · <b>{landFigures.remaining} {landUnit}</b> free
                    </span>
                  )}
                  {exceedsLand && (
                    <span className="cp-area-limit-warning" id="cultivation-area-warning" role="status">
                      <svg aria-hidden="true" viewBox="0 0 20 20">
                        <path d="M10 2.5 18 17H2L10 2.5Z" />
                        <path d="M10 7v4m0 2.5h.01" />
                      </svg>
                      <span>
                        Your land is {landFigures.total} {landUnit} and only {landFigures.remaining} {landUnit} is still free
                        {landFigures.allocated > 0 ? ` (${landFigures.allocated} ${landUnit} is already allocated to your other crops)` : ''}. Enter{' '}
                        {landFigures.remaining} {landUnit} or less.
                      </span>
                    </span>
                  )}
                  {!exceedsLand && exceedsPlotArea && (
                    <span className="cp-area-limit-warning" id="cultivation-area-warning" role="status">
                      <svg aria-hidden="true" viewBox="0 0 20 20">
                        <path d="M10 2.5 18 17H2L10 2.5Z" />
                        <path d="M10 7v4m0 2.5h.01" />
                      </svg>
                      <span>
                        Area entered exceeds {plot.name}&apos;s limit of {plot.area} {plot.areaUnit}.
                      </span>
                    </span>
                  )}
                  {plots.length > 1 && (
                    <select value={form.plotId} onChange={set('plotId')} aria-label="Plot">
                      {plots.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                          {p.area ? ` · ${p.area} ${p.areaUnit}` : ''}
                        </option>
                      ))}
                    </select>
                  )}
                  {plot && plots.length <= 1 && (
                    <span className="cp-hint">
                      {plot.name}
                      {plot.area ? ` · ${plot.area} ${plot.areaUnit}` : ''}
                    </span>
                  )}
                </label>
                <label className="cp-field">
                  <span>Season</span>
                  {!form.cropId ? (
                    <input readOnly value="" placeholder="Choose a crop first" />
                  ) : assessment.status === 'loading' && !calendarFor.length ? (
                    <input readOnly value="" placeholder="Reading the crop calendar…" />
                  ) : calendarFor.length > 1 ? (
                    <select value={form.season} onChange={(e) => chooseSeason(e.target.value)}>
                      {calendarFor.map((o) => (
                        <option key={o.season} value={o.season}>
                          {o.season} ({o.windows.map((w) => w.label).join(' or ')})
                        </option>
                      ))}
                    </select>
                  ) : calendarFor.length === 1 ? (
                    <input readOnly aria-readonly="true" value={`${calendarFor[0].season} (${calendarFor[0].windows.map((w) => w.label).join(' or ')})`} />
                  ) : data ? (
                    <select value={form.season} onChange={set('season')}>
                      <option value="">Choose a season (unverified)</option>
                      {data.seasons.unverifiedChoices.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input readOnly value="" />
                  )}
                  {calendarFor.length > 0 && (
                    <span className="cp-hint">
                      {seasonOption && autoSeason && seasonOption.season === autoSeason.season
                        ? 'Detected from the crop calendar: the next sowing window.'
                        : 'From the crop calendar.'}
                    </span>
                  )}
                </label>
                <div className="cp-field" style={{ gridColumn: '1 / -1' }}>
                  <span>Sowing date *</span>
                  {!form.cropId ? (
                    <span className="cp-hint">Choose a crop first.</span>
                  ) : !dateMin ? (
                    <span className="cp-hint">Reading the crop calendar…</span>
                  ) : (
                    <>
                      <span className="cp-date-value">
                        {form.sowingDate ? formatDate(form.sowingDate) : 'Pick a day in the calendar'}
                        {seasonOption ? <span className="cp-small"> · {seasonOption.season}</span> : null}
                      </span>
                      <SowingCalendar
                        start={dateMin}
                        end={dateMax}
                        value={form.sowingDate}
                        today={today}
                        month={calendarMonth}
                        setMonth={(value) => setUi({ calendarMonth: value })}
                        onChange={(value) => dispatch(wizardActions.setField({ name: 'sowingDate', value }))}
                      />
                    </>
                  )}
                </div>
                <label className="cp-field">
                  <span>Available budget (₹) *</span>
                  <input type="number" min="0" step="100" value={form.budget} onChange={set('budget')} />
                </label>
                <label className="cp-field">
                  <span>Variety (optional)</span>
                  <input value={form.variety} onChange={set('variety')} maxLength={120} />
                </label>
              </div>
              {pick && pick.check.status === 'invalid' && <p className="cp-check cp-check-invalid">{pick.check.message}</p>}
              {wrongDate && (
                <div className="cp-check cp-check-late" role="alert">
                  <strong>Wrong sowing date for {selectedCrop?.name || 'this crop'}.</strong> {pick.check.message} You can keep this date,
                  but you must give a reason and your supervisor will check it.
                </div>
              )}
              {data?.crop?.id === form.cropId && (
                <SoilAdvice assessment={data} cropName={selectedCrop?.name} onPick={chooseCrop} />
              )}
              <div className="cp-actions">
                <button type="button" className="cp-btn cp-primary" onClick={() => goTo(1)} disabled={!form.cropId}>
                  Next: checks
                </button>
              </div>
            </section>
          )}

          {step === 1 && (
            <>
              {assessment.status === 'loading' && <Loading text="Checking…" />}
              <ErrorBox message={assessment.error} />
              {data && (
                <>
                  <AssessmentSummary assessment={data} sowingDate={form.sowingDate} />
                  <SoilAdvice
                    assessment={data}
                    cropName={selectedCrop?.name}
                    onPick={(id) => {
                      chooseCrop(id);
                      setStep(0);
                    }}
                  />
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
                            <button type="button" className="cp-link" onClick={() => { chooseCrop(a.id); setStep(0); }}>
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
                <button type="button" className="cp-btn" onClick={() => setStep(0)}>
                  Back
                </button>
                <button type="button" className="cp-btn cp-primary" onClick={() => goTo(2)}>
                  Build timeline
                </button>
              </div>
            </>
          )}

          {step === 2 && (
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
                <button type="button" className="cp-btn" onClick={() => setStep(1)} disabled={saving}>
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
                    <h4>
                      <span aria-hidden="true">{cropIcon(r.crop.id)}</span>
                      {r.crop.name}
                    </h4>
                    {r.known > 0 && (
                      <div className="cp-bar" style={{ margin: '4px 0 8px' }} aria-hidden="true">
                        <span style={{ width: `${Math.round((r.passed / r.known) * 100)}%` }} />
                      </div>
                    )}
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
                        chooseCrop(r.crop.id);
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
