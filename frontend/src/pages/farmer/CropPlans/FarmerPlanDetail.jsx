// One crop plan, seen by the farmer: status, timeline, accept / request changes, progress, completion.
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useNavigate, useParams } from 'react-router-dom';
import {
  AssessmentSummary,
  SoilAdvice,
  ErrorBox,
  EventList,
  Loading,
  PageShell,
  ReasonDialog,
  StatusBadge,
  TimelineTable,
  VersionDiff,
  VersionHistory,
  WarningList,
} from '../../../features/cropPlanning/components';
import { cropIcon, money } from '../../../features/cropPlanning/labels';
import { changedFields } from '../../../features/cropPlanning/logic/diff';
import { formatDate, todayIst } from '../../../features/cropPlanning/logic/sowing';
import {
  acceptPlan,
  cancelPlan,
  completePlan,
  deletePlan,
  fetchPlanDetail,
  requestPlanCancellation,
  requestPlanRevision,
  selectCropPlanning,
  submitPlan,
  uiActions,
  withdrawPlan,
} from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';
import { offSocket, onSocket } from '../../../services/socket';

export default function FarmerPlanDetail() {
  const { planId } = useParams();
  const navigate = useNavigate();
  const dispatch = useCropPlanningPage((d) => d(fetchPlanDetail(planId)), [planId]);
  const cp = useSelector(selectCropPlanning);
  const plan = cp.plans.current && String(cp.plans.current.id) === String(planId) ? cp.plans.current : null;
  const versions = cp.versions.items;
  const events = cp.events.items;
  const progress = cp.progress.items;
  const { dialog, busy, error, notice, selectedVersionId, selectedActivities } = cp.ui;
  const setUi = (patch) => dispatch(uiActions.setUi(patch));

  // Live refresh when the supervisor acts on this plan.
  useEffect(() => {
    const refresh = (payload) => String(payload?.id) === String(planId) && dispatch(fetchPlanDetail(planId));
    onSocket('crop-plans:change', refresh);
    return () => offSocket('crop-plans:change', refresh);
  }, [dispatch, planId]);

  if (!plan) {
    return (
      <PageShell title="Crop plan" backTo="/farmer/crop-plans">
        {cp.planUi.status === 'error' ? <ErrorBox message={cp.planUi.error} onRetry={() => dispatch(fetchPlanDetail(planId))} /> : <Loading />}
      </PageShell>
    );
  }

  const current = versions.find((v) => v.id === plan.currentVersionId) ?? versions[versions.length - 1];
  const shown = versions.find((v) => v.id === selectedVersionId) ?? current;
  const isInitialGeneratedVersion = shown?.versionNo === 1 && shown.kind === 'generated';
  const previous = shown ? versions.find((v) => v.versionNo === shown.versionNo - 1) : null;
  const accepted = versions.find((v) => v.id === plan.acceptedVersionId);
  const timeline = plan.status === 'active' || plan.status === 'completed' ? accepted ?? shown : shown;
  const isActive = plan.status === 'active';
  const today = todayIst();
  const doneCount = progress.filter((p) => p.completedAt).length;
  const total = accepted?.activities.length || 0;
  const currentStage = accepted?.activities.find((a) => a.start && a.end && a.start <= today && today <= a.end && !progress.find((p) => p.activityId === a.id && p.completedAt));
  const upcoming = accepted?.activities.filter((a) => a.start && a.start > today).slice(0, 3) || [];
  const overdue = accepted?.activities.filter((a) => a.end && a.end < today && !progress.find((p) => p.activityId === a.id && p.completedAt)) || [];
  const harvest = accepted?.activities.find((a) => a.id === 'harvest');

  async function run(thunk, success) {
    setUi({ busy: true, error: null });
    try {
      await dispatch(thunk).unwrap();
      setUi({ busy: false, dialog: null, notice: success, selectedActivities: [] });
      return true;
    } catch (err) {
      setUi({ busy: false, error: typeof err === 'string' ? err : err?.message });
      return false;
    }
  }

  const missingReasons = (plan.assessment?.warnings || []).filter((w) => w.requiresReason && (plan.overrides?.[w.code] || '').trim().length < 5);

  return (
    <PageShell
      title={`${plan.cropName} · ${plan.season}`}
      subtitle={`Sowing ${formatDate(plan.sowingDate)} · ${plan.area} ${plan.areaUnit} · budget ${money(plan.budget)} · plot ${plan.plot?.name || ''}`}
      backTo="/farmer/crop-plans"
      icon={cropIcon(plan.refCropId || plan.cropName)}
      actions={<StatusBadge status={plan.status} />}
    >
      {notice && <div className="cp-success">{notice}</div>}
      <ErrorBox message={!dialog ? error : null} />

      {/* What the farmer can do now */}
      <section className="cp-card">
        {plan.status === 'draft' && (
          <>
            <p>This plan is a draft. Submit it so your supervisor can verify the timeline.</p>
            {missingReasons.length > 0 && <p className="cp-check cp-check-caution">Edit the plan to give a reason for: {missingReasons.map((w) => w.title).join('; ')}.</p>}
            <div className="cp-actions">
              <button type="button" className="cp-btn cp-danger" disabled={busy} onClick={async () => (await run(deletePlan(plan.id), 'Draft deleted')) && navigate('/farmer/crop-plans')}>
                Delete draft
              </button>
              <button type="button" className="cp-btn" onClick={() => navigate(`/farmer/crop-plans/${plan.id}/edit`)}>
                Edit
              </button>
              <button type="button" className="cp-btn cp-primary" disabled={busy || missingReasons.length > 0} onClick={() => run(submitPlan({ id: plan.id }), 'Sent to your supervisor.')}>
                Submit to supervisor
              </button>
            </div>
          </>
        )}
        {plan.status === 'pending_supervisor' && <p>Waiting for your supervisor to verify the plan.</p>}
        {plan.status === 'pending_supervisor' && (
          <div className="cp-actions">
            <button type="button" className="cp-btn cp-warn-btn" disabled={busy} onClick={() => run(withdrawPlan({ id: plan.id }), 'Plan withdrawn. You can now edit or delete it.')}>
              Withdraw for editing
            </button>
          </div>
        )}
        {plan.status === 'changes_requested' && (
          <>
            <p>Your supervisor asked for changes:</p>
            <div className="cp-quote">{[...events].reverse().find((e) => e.action === 'changes_requested')?.message}</div>
            <div className="cp-actions">
              <button type="button" className="cp-btn cp-primary" onClick={() => navigate(`/farmer/crop-plans/${plan.id}/edit`)}>
                Update and resubmit
              </button>
            </div>
          </>
        )}
        {plan.status === 'pending_farmer' && (
          <>
            <p>Your supervisor sent a verified timeline. Accept it to start tracking, or ask for changes.</p>
            <div className="cp-actions">
              <button type="button" className="cp-btn cp-warn-btn" onClick={() => setUi({ dialog: 'revision', error: null })}>
                Request changes
              </button>
              <button type="button" className="cp-btn cp-primary" disabled={busy} onClick={() => run(acceptPlan({ id: plan.id }), 'Timeline accepted. The plan is now active.')}>
                Accept timeline
              </button>
            </div>
          </>
        )}
        {plan.status === 'revision_requested' && (
          <p>
            {plan.cropId
              ? 'Your crop modification request is with your supervisor. The current timeline and progress remain unchanged until you accept a revision.'
              : 'You asked for changes. Waiting for your supervisor to revise the timeline.'}
          </p>
        )}
        {plan.status === 'cancellation_requested' && <p>Your cancellation request is waiting for supervisor approval. The crop remains active until a decision is made.</p>}
        {isActive && (
          <>
            <div className="cp-grid">
              <div>
                <div className="cp-muted">Progress</div>
                <div className="cp-stat">
                  {doneCount} / {total}
                </div>
                <div className="cp-bar">
                  <span style={{ width: `${total ? Math.round((doneCount / total) * 100) : 0}%` }} />
                </div>
              </div>
              <div>
                <div className="cp-muted">Current stage</div>
                <div>{currentStage ? currentStage.title : '—'}</div>
              </div>
              <div>
                <div className="cp-muted">Expected harvest</div>
                <div>{harvest?.start ? `${formatDate(harvest.start)} – ${formatDate(harvest.end)}` : 'Not set'}</div>
              </div>
              <div>
                <div className="cp-muted">Overdue</div>
                <div className={overdue.length ? 'cp-overdue' : ''}>{overdue.length ? overdue.map((a) => a.title).join(', ') : 'None'}</div>
              </div>
            </div>
            {upcoming.length > 0 && <p className="cp-muted">Next: {upcoming.map((a) => `${a.title} (${formatDate(a.start)})`).join(' · ')}</p>}
            <div className="cp-actions">
              <button type="button" className="cp-btn cp-warn-btn" onClick={() => setUi({ dialog: 'revision', error: null })}>
                Request modification
              </button>
              <button type="button" className="cp-btn cp-danger" onClick={() => setUi({ dialog: 'request-cancellation', error: null })}>
                Request cancellation
              </button>
              <button
                type="button"
                className="cp-btn"
                onClick={() => navigate(`/farmer/crop-timeline?cropId=${encodeURIComponent(plan.cropId)}`)}
              >
                Track activity completion
              </button>
              <button type="button" className="cp-btn cp-primary" onClick={() => setUi({ dialog: 'complete', error: null })}>
                Mark crop cycle completed
              </button>
            </div>
          </>
        )}
        {plan.status === 'completed' && (
          <p>
            Harvested {formatDate(plan.harvestDate)}
            {plan.actualYield !== null ? ` · yield ${plan.actualYield} ${plan.yieldUnit || ''}` : ''}. Added to your crop history.
          </p>
        )}
        {plan.status === 'cancelled' && <p>This plan was cancelled.</p>}
        {plan.status === 'pending_farmer' && (
          <div className="cp-actions">
            <button type="button" className="cp-link cp-danger" onClick={() => setUi({ dialog: 'cancel', error: null })}>
              Cancel plan
            </button>
          </div>
        )}
      </section>

      <div className="cp-two">
        <section className="cp-card">
          <h2>
            Timeline {timeline ? `v${timeline.versionNo}` : ''}
            {isActive ? ' (accepted)' : ''}
          </h2>
          {(plan.status === 'pending_farmer' || isActive) && (
            <p className="cp-muted">
              Tick activities you want changed, then send your {isActive ? 'modification' : 'change'} request to your supervisor.
            </p>
          )}
          {timeline && (
            <TimelineTable
              activities={timeline.activities}
              changed={previous && timeline === shown ? changedFields(previous.activities, shown.activities) : {}}
              progress={isActive || plan.status === 'completed' ? progress : undefined}
              selectable={plan.status === 'pending_farmer' || isActive}
              selected={selectedActivities}
              onSelect={(id) => dispatch(uiActions.toggleActivity(id))}
            />
          )}
          {previous && <VersionDiff before={previous} after={shown} />}
        </section>
        <aside>
          <section className="cp-card">
            <h3>Versions</h3>
            <VersionHistory versions={versions} selectedId={shown?.id} onSelect={(id) => setUi({ selectedVersionId: id })} />
          </section>
          <section className="cp-card">
            <h3>History</h3>
            <EventList events={events} />
          </section>
        </aside>
      </div>

      {!isInitialGeneratedVersion && (
        <>
          <AssessmentSummary assessment={plan.assessment} />
          <SoilAdvice assessment={plan.assessment} cropName={plan.cropName} />
          <section className="cp-card">
            <h2>Warnings</h2>
            <WarningList warnings={plan.assessment?.warnings} readOnlyReasons={plan.overrides} />
            <p className="cp-small">Reference dataset {plan.datasetVersion}.</p>
          </section>
        </>
      )}

      {dialog === 'revision' && (
        <ReasonDialog
          title={isActive ? 'Request a crop modification' : 'Request timeline changes'}
          label={isActive ? 'What should your supervisor change in the crop timeline?' : 'What should change?'}
          confirmText="Send to supervisor"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(requestPlanRevision({ id: plan.id, message: fd.get('message'), activityIds: selectedActivities }), 'Sent to your supervisor.')}
        >
          {selectedActivities.length > 0 && <p className="cp-small">Activities: {selectedActivities.join(', ')}</p>}
        </ReasonDialog>
      )}
      {dialog === 'cancel' && (
        <ReasonDialog
          title="Cancel this crop plan?"
          label="Reason"
          confirmText="Cancel plan"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(cancelPlan({ id: plan.id, reason: fd.get('message') }), 'Plan cancelled.')}
        />
      )}
      {dialog === 'request-cancellation' && (
        <ReasonDialog
          title="Request cancellation"
          label="Why do you need to cancel this active crop?"
          confirmText="Send request"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(requestPlanCancellation({ id: plan.id, reason: fd.get('message') }), 'Cancellation request sent to your supervisor.')}
        />
      )}
      {dialog === 'complete' && (
        <ReasonDialog
          title="Complete the crop cycle"
          confirmText="Save to crop history"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) =>
            run(
              completePlan({
                id: plan.id,
                actualSowingDate: fd.get('actualSowingDate'),
                harvestDate: fd.get('harvestDate'),
                actualYield: fd.get('actualYield'),
                yieldUnit: fd.get('yieldUnit'),
              }),
              'Crop cycle completed and added to your history.',
            )
          }
        >
          <div className="cp-form-grid">
            <label className="cp-field">
              <span>Actual sowing date *</span>
              <input type="date" name="actualSowingDate" required max={today} defaultValue={progress.find((p) => p.activityId === 'sowing')?.actualStart || ''} />
            </label>
            <label className="cp-field">
              <span>Actual harvest date *</span>
              <input type="date" name="harvestDate" required max={today} />
            </label>
            <label className="cp-field">
              <span>Actual yield (optional)</span>
              <input type="number" name="actualYield" min="0" step="0.01" />
            </label>
            <label className="cp-field">
              <span>Unit</span>
              <select name="yieldUnit" defaultValue="quintal">
                <option value="quintal">quintal</option>
                <option value="kg">kg</option>
                <option value="tonne">tonne</option>
              </select>
            </label>
          </div>
        </ReasonDialog>
      )}
    </PageShell>
  );
}
