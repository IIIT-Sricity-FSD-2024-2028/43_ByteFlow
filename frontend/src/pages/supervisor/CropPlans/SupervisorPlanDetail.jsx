// Supervisor review: Approve and send, Edit and send, or Request changes from the farmer.
import { useEffect } from 'react';
import { useSelector } from 'react-redux';
import { useParams } from 'react-router-dom';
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
import { formatDate } from '../../../features/cropPlanning/logic/sowing';
import {
  approvePlan,
  approvePlanCancellation,
  cancelPlan,
  declinePlanCancellation,
  declinePlanModification,
  fetchPlanDetail,
  requestPlanChanges,
  selectCropPlanning,
  uiActions,
} from '../../../features/cropPlanning/slices';
import { useCropPlanningPage } from '../../../features/cropPlanning/useCropPlanningPage';
import { offSocket, onSocket } from '../../../services/socket';

function validate(activities) {
  if (!activities.length) return 'The timeline needs at least one activity.';
  let previous = null;
  for (const a of activities) {
    if (!a.title?.trim()) return 'Every activity needs a title.';
    if (a.start && a.end && a.end < a.start) return `"${a.title}" ends before it starts.`;
    if (previous && a.start && a.start <= (previous.end || previous.start)) {
      return `"${a.title}" starts on ${formatDate(a.start)}, before "${previous.title}" ends on ${formatDate(previous.end || previous.start)}. Each task must start after the previous task ends.`;
    }
    if (a.estimatedCost !== null && a.estimatedCost !== undefined && !(Number(a.estimatedCost) >= 0)) return `"${a.title}" has an invalid cost.`;
    if (a.start) previous = a;
  }
  return null;
}

export default function SupervisorPlanDetail() {
  const { planId } = useParams();
  const dispatch = useCropPlanningPage((d) => d(fetchPlanDetail(planId)), [planId]);
  const cp = useSelector(selectCropPlanning);
  const plan = cp.plans.current && String(cp.plans.current.id) === String(planId) ? cp.plans.current : null;
  const versions = cp.versions.items;
  const events = cp.events.items;
  const progress = cp.progress.items;
  const { dialog, busy, error, notice, selectedVersionId, draftActivities } = cp.ui;
  const setUi = (patch) => dispatch(uiActions.setUi(patch));

  useEffect(() => {
    const refresh = (payload) => String(payload?.id) === String(planId) && dispatch(fetchPlanDetail(planId));
    onSocket('crop-plans:change', refresh);
    return () => offSocket('crop-plans:change', refresh);
  }, [dispatch, planId]);

  if (!plan) {
    return (
      <PageShell title="Crop plan" backTo="/supervisor/crop-plans">
        {cp.planUi.status === 'error' ? <ErrorBox message={cp.planUi.error} onRetry={() => dispatch(fetchPlanDetail(planId))} /> : <Loading />}
      </PageShell>
    );
  }

  const current = versions.find((v) => v.id === plan.currentVersionId) ?? versions[versions.length - 1];
  const shown = versions.find((v) => v.id === selectedVersionId) ?? current;
  const previous = shown ? versions.find((v) => v.versionNo === shown.versionNo - 1) : null;
  const canReview = ['pending_supervisor', 'revision_requested'].includes(plan.status);
  const activeModification = plan.status === 'revision_requested' && Boolean(plan.cropId);
  const canCancelDirectly =
    ['draft', 'pending_supervisor', 'changes_requested', 'pending_farmer'].includes(plan.status) ||
    (plan.status === 'revision_requested' && !plan.cropId);
  const lastRevision = [...events].reverse().find((e) => e.action === 'revision_requested');
  const lastCancellation = [...events].reverse().find((e) => e.action === 'cancellation_requested');
  const editing = Array.isArray(draftActivities);
  const plannedCost = (editing ? draftActivities : shown?.activities || []).reduce((sum, a) => sum + (Number(a.estimatedCost) || 0), 0);

  async function run(thunk, success) {
    setUi({ busy: true, error: null });
    try {
      await dispatch(thunk).unwrap();
      setUi({ busy: false, dialog: null, notice: success, draftActivities: null, selectedVersionId: null });
    } catch (err) {
      setUi({ busy: false, error: typeof err === 'string' ? err : err?.message });
    }
  }

  function sendEdited(comment) {
    const problem = validate(draftActivities);
    if (problem) return setUi({ error: problem });
    return run(approvePlan({ id: plan.id, activities: draftActivities, comment }), 'Revised timeline sent to the farmer.');
  }

  function addActivity() {
    const id = `custom-${Date.now().toString(36)}`;
    setUi({
      draftActivities: [
        ...draftActivities,
        { id, type: 'custom', title: 'New activity', description: '', start: null, end: null, resources: [], estimatedCost: null, actions: [], basis: 'Added by supervisor' },
      ],
    });
  }

  const loc = plan.farmer?.location;
  return (
    <PageShell
      title={`${plan.farmer?.name || 'Farmer'} · ${plan.cropName}`}
      subtitle={`${plan.season} · sowing ${formatDate(plan.sowingDate)} · ${plan.area} ${plan.areaUnit} · budget ${money(plan.budget)}`}
      backTo="/supervisor/crop-plans"
      icon={cropIcon(plan.refCropId || plan.cropName)}
      actions={<StatusBadge status={plan.status} />}
    >
      {notice && <div className="cp-success">{notice}</div>}
      <ErrorBox message={!dialog ? error : null} />

      <section className="cp-card">
        <h2>Farmer and farm</h2>
        <div className="cp-farm-info-grid">
          <div className="cp-farm-info-item">
            <span>Farmer</span>
            <strong>{plan.farmer?.name || 'Not available'}</strong>
          </div>
          <div className="cp-farm-info-item">
            <span>Contact</span>
            <strong>{plan.farmer?.phone || 'No phone provided'}</strong>
          </div>
          <div className="cp-farm-info-item">
            <span>Farm location</span>
            <strong>{[loc?.villageTown, loc?.district, loc?.state].filter(Boolean).join(', ') || 'No location recorded'}</strong>
          </div>
          <div className="cp-farm-info-item">
            <span>Selected plot</span>
            <strong>{plan.plot?.name || 'Not recorded'}</strong>
            <p className="cp-small">
              {plan.plot?.area ? `${plan.plot.area} ${plan.plot.areaUnit}` : 'Area not recorded'} · soil {plan.plot?.soilType || 'not recorded'} · irrigation {plan.plot?.irrigation || 'not recorded'}
            </p>
          </div>
        </div>
        {plan.needsVerification && (
          <p className="cp-check cp-check-caution">Needs verification: {(plan.assessment?.verificationReasons || []).join(' ')}</p>
        )}
        {lastRevision && plan.status === 'revision_requested' && (
          <>
            <p>Farmer's feedback:</p>
            <div className="cp-quote">{lastRevision.message}</div>
            {lastRevision.activityIds?.length > 0 && <p className="cp-small">About: {lastRevision.activityIds.join(', ')}</p>}
          </>
        )}
        {plan.status === 'cancellation_requested' && (
          <>
            <p>Farmer requested cancellation:</p>
            <div className="cp-quote">{lastCancellation?.message || 'No reason provided.'}</div>
            <div className="cp-actions">
              <button type="button" className="cp-btn cp-danger" disabled={busy} onClick={() => setUi({ dialog: 'approve-cancellation', error: null })}>
                Approve cancellation
              </button>
              <button type="button" className="cp-btn cp-warn-btn" onClick={() => setUi({ dialog: 'decline-cancellation', error: null })}>
                Decline with reason
              </button>
            </div>
          </>
        )}
      </section>

      <section className="cp-card">
        <h2>{editing ? 'Editing timeline' : `Timeline v${shown?.versionNo ?? ''}`}</h2>
        <p className="cp-muted">Planned cost of listed activities: {money(plannedCost)} · farmer's budget {money(plan.budget)}</p>
        {editing ? (
          <>
            <TimelineTable activities={draftActivities} editable onChange={(list) => setUi({ draftActivities: list })} changed={changedFields(current.activities, draftActivities)} />
            <div className="cp-actions">
              <button type="button" className="cp-btn" onClick={addActivity}>
                + Add activity
              </button>
              <button type="button" className="cp-btn" onClick={() => setUi({ draftActivities: null, error: null })}>
                Discard edits
              </button>
              <button type="button" className="cp-btn cp-primary" onClick={() => setUi({ dialog: 'send', error: null })}>
                Save and send to farmer
              </button>
            </div>
          </>
        ) : (
          shown && (
            <TimelineTable
              activities={shown.activities}
              changed={previous ? changedFields(previous.activities, shown.activities) : {}}
              progress={['active', 'completed'].includes(plan.status) ? progress : undefined}
            />
          )
        )}
        {canReview && !editing && (
          <div className="cp-actions">
            <button type="button" className="cp-btn" onClick={() => setUi({ draftActivities: current.activities.map((a) => ({ ...a })), selectedVersionId: null, error: null })}>
              Edit timeline
            </button>
            {!activeModification && (
              <button type="button" className="cp-btn cp-primary" disabled={busy} onClick={() => setUi({ dialog: 'approve', error: null })}>
                Approve and send
              </button>
            )}
            {!activeModification && (
              <button type="button" className="cp-btn cp-warn-btn" onClick={() => setUi({ dialog: 'changes', error: null })}>
                Request changes
              </button>
            )}
            {activeModification && (
              <button type="button" className="cp-btn cp-warn-btn" onClick={() => setUi({ dialog: 'decline-modification', error: null })}>
                Decline modification request
              </button>
            )}
          </div>
        )}
        {canCancelDirectly && !editing && (
          <div className="cp-actions">
            <button type="button" className="cp-link cp-danger" onClick={() => setUi({ dialog: 'cancel', error: null })}>
              Cancel plan
            </button>
          </div>
        )}
        {!editing && previous && <VersionDiff before={previous} after={shown} />}
      </section>

      <div className="cp-grid">
        <section className="cp-card">
          <h3>Versions</h3>
          <VersionHistory versions={versions} selectedId={shown?.id} onSelect={(id) => setUi({ selectedVersionId: id })} />
        </section>
        <section className="cp-card">
          <h3>History</h3>
          <EventList events={events} />
        </section>
      </div>

      <AssessmentSummary assessment={plan.assessment} />
      <SoilAdvice assessment={plan.assessment} cropName={plan.cropName} />
      <section className="cp-card">
        <h2>Warnings and farmer's reasons</h2>
        <WarningList warnings={plan.assessment?.warnings} readOnlyReasons={plan.overrides} />
        <p className="cp-small">Reference dataset {plan.datasetVersion}.</p>
      </section>

      {dialog === 'changes' && (
        <ReasonDialog
          title="Request changes from the farmer"
          label="What should the farmer correct or reconsider?"
          confirmText="Send"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(requestPlanChanges({ id: plan.id, message: fd.get('message') }), 'Sent back to the farmer.')}
        />
      )}
      {dialog === 'approve' && (
        <ReasonDialog
          title="Approve and send this timeline?"
          confirmText="Approve and send"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(approvePlan({ id: plan.id, comment: fd.get('comment') || undefined }), 'Timeline sent to the farmer.')}
        >
          <label className="cp-field">
            <span>Comment for the farmer (optional)</span>
            <textarea name="comment" rows={3} />
          </label>
        </ReasonDialog>
      )}
      {dialog === 'send' && (
        <ReasonDialog
          title="Send the revised timeline?"
          confirmText="Save and send"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => sendEdited(fd.get('comment') || undefined)}
        >
          <label className="cp-field">
            <span>What you changed (shown to the farmer)</span>
            <textarea name="comment" rows={3} />
          </label>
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
      {dialog === 'decline-modification' && (
        <ReasonDialog
          title="Decline modification request"
          label="Explain why the crop timeline cannot be modified"
          confirmText="Decline request"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(declinePlanModification({ id: plan.id, reason: fd.get('message') }), 'Modification request declined.')}
        />
      )}
      {dialog === 'approve-cancellation' && (
        <ReasonDialog
          title="Approve crop cancellation?"
          confirmText="Approve cancellation"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={() => run(approvePlanCancellation({ id: plan.id }), 'Crop cancellation approved.')}
        >
          <p className="cp-small">Pending activities will stop. Completed activities, expenses, timeline versions, and crop history will be preserved.</p>
        </ReasonDialog>
      )}
      {dialog === 'decline-cancellation' && (
        <ReasonDialog
          title="Decline cancellation request"
          label="Explain why the crop must remain active"
          confirmText="Decline request"
          busy={busy}
          error={error}
          onCancel={() => setUi({ dialog: null })}
          onConfirm={(fd) => run(declinePlanCancellation({ id: plan.id, reason: fd.get('message') }), 'Cancellation request declined.')}
        />
      )}
    </PageShell>
  );
}
