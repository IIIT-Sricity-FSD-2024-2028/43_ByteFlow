// The crop plan workflow. Each change locks the plan, checks who is asking and records an event.
import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, EntityManager, In } from 'typeorm';
import { User } from '../users/user.entity';
import { Role } from '../rbac/roles';
import { AssessmentService } from './assessment.service';
import { ActionDto, CompleteDto, PlanDto, ProgressDto } from './crops.dto';
import { CropHistory, CropPlan, PlanEvent, PlanVersion, Plot, Progress } from './crops.entity';
import { LandService } from './land.service';
import { isIsoDate, todayIst } from './logic/dates';
import { cleanActivities, TimelineActivity, validateActivities } from './logic/timeline';
import { nextStatus, PlanAction, PlanActor, PlanStatus, STATUS_LABEL } from './logic/transitions';
import { notify } from './notices';
import { cropById } from './reference';
import { availableSupervisor, supervisedFarmers, supervisorOf } from './supervising';

const MIN_REASON = 5;
const LIVE_TIMELINE: PlanStatus[] = ['active', 'pending_farmer', 'revision_requested', 'cancellation_requested'];
const FARMER_ACTIONS = ['submit', 'withdraw', 'accept', 'request_revision', 'reject_proposal', 'request_cancellation', 'cancel'];
const SUPERVISOR_ACTIONS = ['request_changes', 'approve', 'propose', 'decline_modification', 'approve_cancellation', 'decline_cancellation', 'cancel'];
const NEEDS_REASON: Partial<Record<PlanAction, string>> = {
  request_changes: 'Tell the farmer what to change.', request_revision: 'Explain what should change.',
  decline_modification: 'Explain why the change cannot be made.', request_cancellation: 'Give a reason for cancelling.',
  decline_cancellation: 'Explain why the crop should stay.', cancel: 'Give a reason for cancelling.', propose: 'Explain why the timeline should change.',
};
const actorOf = (user: User): PlanActor => (user.role === Role.Farmer ? 'farmer' : 'supervisor');
const roleName = (user: User) => (user.role === Role.Farmer ? 'Farmer' : 'Supervisor');

export interface Activity extends TimelineActivity {
  done: boolean;
  overdue: boolean;
}

/** The timeline in force with what has actually happened. */
export function withProgress(activities: TimelineActivity[], progress: Progress[], live: boolean, today = todayIst()): Activity[] {
  return activities.map((a) => {
    const done = Boolean(progress.find((p) => p.activityId === a.id)?.completedAt);
    return { ...a, done, overdue: live && !done && Boolean(a.end && a.end < today) };
  });
}

function stageOf(plan: CropPlan, activities: Activity[], today = todayIst()) {
  if (plan.status === 'completed') return 'Harvested';
  if (plan.status === 'cancelled') return 'Cancelled';
  if (!plan.acceptedVersionId) return 'Planning';
  const done = (id: string) => activities.find((a) => a.id === id)?.done;
  const started = (id: string) => activities.find((a) => a.id === id)?.start;
  if (done('harvest')) return 'Post-harvest';
  if (started('harvest') && started('harvest')! <= today) return 'Ready for harvest';
  return done('sowing') ? 'Growing' : 'Preparing to sow';
}

@Injectable()
export class PlansService {
  constructor(@InjectDataSource() private readonly db: DataSource, private readonly assessment: AssessmentService, private readonly land: LandService) {}

  private async summaries(plans: CropPlan[], manager = this.db.manager) {
    if (!plans.length) return [];
    const [versions, progress, plots, farmers] = await Promise.all([
      manager.findBy(PlanVersion, { id: In(plans.map((p) => p.acceptedVersionId ?? 0)) }),
      manager.findBy(Progress, { planId: In(plans.map((p) => p.id)) }),
      manager.findBy(Plot, { id: In(plans.map((p) => p.plotId)) }),
      manager.findBy(User, { id: In(plans.map((p) => p.farmerId)) }),
    ]);
    return plans.map((p) => {
      const accepted = versions.find((v) => v.id === p.acceptedVersionId);
      const activities = withProgress(accepted?.activities ?? [], progress.filter((r) => r.planId === p.id), LIVE_TIMELINE.includes(p.status));
      const harvest = activities.find((a) => a.id === 'harvest');
      const { assessment, overrides, ...row } = p;
      return {
        ...row,
        statusLabel: p.status === 'pending_farmer' && p.acceptedVersionId ? 'Revision proposed' : STATUS_LABEL[p.status],
        farmerName: farmers.find((f) => f.id === p.farmerId)?.name ?? null,
        plotName: plots.find((x) => x.id === p.plotId)?.name ?? null,
        stage: stageOf(p, activities),
        expectedHarvest: harvest?.start ?? assessment?.plannedHarvest ?? null,
        activities: LIVE_TIMELINE.includes(p.status) ? activities : [],
        doneCount: activities.filter((a) => a.done).length,
        activityCount: activities.length,
        overdueCount: activities.filter((a) => a.overdue).length,
      };
    });
  }

  async list(user: User) {
    const repo = this.db.manager;
    if (actorOf(user) === 'farmer') return this.summaries(await repo.find(CropPlan, { where: { farmerId: user.id }, order: { id: 'DESC' } }));
    const farmers = await supervisedFarmers(repo, user.id);
    const plans = farmers.length ? await repo.find(CropPlan, { where: { supervisorId: user.id, farmerId: In(farmers) }, order: { updatedAt: 'DESC' } }) : [];
    return this.summaries(plans.filter((p) => p.status !== 'draft'));
  }

  // The owning farmer, or the assigned supervisor while still supervising. Anyone else is told it does not exist.
  private async find(manager: EntityManager, user: User, id: number, lock = false): Promise<CropPlan> {
    const plan = await manager.findOne(CropPlan, { where: { id }, ...(lock && { lock: { mode: 'pessimistic_write' as const } }) });
    const mine = plan && (actorOf(user) === 'farmer'
      ? plan.farmerId === user.id
      : plan.status !== 'draft' && plan.supervisorId === user.id && (await supervisorOf(manager, plan.farmerId)) === user.id);
    if (!mine) throw new NotFoundException('Crop plan not found');
    return plan!;
  }

  async detail(user: User, id: number) {
    const manager = this.db.manager;
    const plan = await this.find(manager, user, id);
    const [[summary], versions, events, progress] = await Promise.all([
      this.summaries([plan]),
      manager.find(PlanVersion, { where: { planId: id }, order: { versionNo: 'ASC' } }),
      manager.find(PlanEvent, { where: { planId: id }, order: { id: 'ASC' } }),
      manager.findBy(Progress, { planId: id }),
    ]);
    return { ...summary, assessment: plan.assessment, overrides: plan.overrides, versions, events, progress };
  }

  private async version(manager: EntityManager, plan: CropPlan, kind: string, activities: TimelineActivity[], authorRole: string, comment: string | null) {
    const count = await manager.countBy(PlanVersion, { planId: plan.id });
    const version = await manager.save(PlanVersion, { planId: plan.id, versionNo: count + 1, kind, activities, authorRole, comment });
    plan.currentVersionId = version.id;
    return version;
  }

  private event(manager: EntityManager, plan: CropPlan, action: string, actorRole: string, message: string | null = null, activityIds: string[] = []) {
    return manager.save(PlanEvent, { planId: plan.id, toStatus: plan.status, action, actorRole, message, activityIds, versionId: plan.currentVersionId });
  }

  private async evaluate(farmerId: number, input: PlanDto, planId?: number) {
    if (!(input.area! > 0)) throw new BadRequestException('Enter the cultivation area.');
    if (input.budget === undefined) throw new BadRequestException('Enter your available budget.');
    if (!isIsoDate(input.sowingDate)) throw new BadRequestException('Choose the sowing date.');
    const evaluated = await this.assessment.evaluate(farmerId, { ...input, planId });
    if (!evaluated.season) throw new BadRequestException(`Choose a season: ${(evaluated.seasons.options.map((o) => o.season) as string[]).concat(evaluated.seasons.unverifiedChoices).join(', ')}.`);
    const timeline = this.assessment.buildTimeline(evaluated, input.sowingDate!);
    return { evaluated, timeline, stored: { ...evaluated, plannedHarvest: timeline.harvestEnd, timelineBasis: timeline.basis } };
  }

  private cleanOverrides(raw?: Record<string, string>) {
    return Object.fromEntries(Object.entries(raw ?? {}).filter(([code, reason]) => /^[A-Z_]{3,40}$/.test(code) && String(reason).trim()).map(([code, reason]) => [code, String(reason).trim().slice(0, 1000)]));
  }

  /** Creates a draft, or rewrites one that is still the farmer's to edit. */
  async save(user: User, dto: PlanDto, id?: number) {
    const existing = id ? await this.find(this.db.manager, user, id) : null;
    if (existing && !['draft', 'changes_requested'].includes(existing.status)) throw new BadRequestException(`The plan cannot be edited while it is "${STATUS_LABEL[existing.status]}".`);
    const { evaluated, timeline, stored } = await this.evaluate(user.id, dto, existing?.id);
    const planId = await this.db.transaction(async (manager) => {
      const plan = await manager.save(CropPlan, {
        ...existing,
        farmerId: user.id, plotId: evaluated.plot.id, refCropId: evaluated.crop.id, cropName: evaluated.crop.name,
        variety: dto.variety || null, season: evaluated.season!, sowingDate: dto.sowingDate!, area: dto.area!, areaUnit: evaluated.plot.areaUnit,
        budget: dto.budget!, status: existing?.status ?? 'draft', assessment: stored, overrides: this.cleanOverrides(dto.overrides ?? existing?.overrides),
        needsVerification: evaluated.needsVerification, datasetVersion: evaluated.datasetVersion,
      } as CropPlan);
      await this.version(manager, plan, 'generated', timeline.activities, 'Farmer', null);
      await manager.update(CropPlan, { id: plan.id }, { currentVersionId: plan.currentVersionId });
      await this.event(manager, plan, existing ? 'edited' : 'created', 'Farmer');
      return plan.id;
    });
    return dto.submit ? this.act(user, planId, 'submit', {}) : this.detail(user, planId);
  }

  async remove(user: User, id: number) {
    const plan = await this.find(this.db.manager, user, id);
    if (plan.status !== 'draft') throw new BadRequestException('Only a draft can be deleted. Cancel the plan instead.');
    await this.db.manager.delete(CropPlan, { id });
    return { id };
  }

  // A completed activity is history; one with recorded work cannot be dropped.
  private async keepRecorded(manager: EntityManager, plan: CropPlan, revised: TimelineActivity[]) {
    const accepted = await manager.findOneBy(PlanVersion, { id: plan.acceptedVersionId! });
    for (const row of await manager.findBy(Progress, { planId: plan.id })) {
      const before = accepted!.activities.find((a) => a.id === row.activityId);
      const after = revised.find((a) => a.id === row.activityId);
      const recorded = row.completedAt || row.actualStart || row.actualCost !== null || row.note;
      if (!before || !recorded) continue;
      if (!after) throw new BadRequestException(`Keep "${before.title}": work has been recorded on it.`);
      const same = (['type', 'title', 'start', 'end'] as const).every((f) => before[f] === after[f]);
      if (row.completedAt && !same) throw new BadRequestException(`"${before.title}" is completed and cannot be changed.`);
    }
  }

  async act(user: User, id: number, action: string, dto: ActionDto) {
    const actor = actorOf(user);
    if (!(actor === 'farmer' ? FARMER_ACTIONS : SUPERVISOR_ACTIONS).includes(action)) throw new NotFoundException('Unknown action');
    const name = action as PlanAction;
    const message = dto.message || null;
    if (NEEDS_REASON[name] && (message?.length ?? 0) < MIN_REASON) throw new BadRequestException(NEEDS_REASON[name]);

    // Submitting re-runs every check against today's date, land and reference data.
    let checked: Awaited<ReturnType<PlansService['evaluate']>> | null = null;
    if (name === 'submit') {
      const plan = await this.find(this.db.manager, user, id);
      checked = await this.evaluate(user.id, { cropId: plan.refCropId, plotId: plan.plotId, area: plan.area, budget: plan.budget, sowingDate: plan.sowingDate, season: plan.season }, plan.id);
    }

    await this.db.transaction(async (manager) => {
      const plan = await this.find(manager, user, id, true);
      const result = nextStatus(name, plan.status, actor);
      if ('error' in result) throw new BadRequestException(result.error);
      const accepted = Boolean(plan.acceptedVersionId);
      if (name === 'cancel' && accepted) throw new BadRequestException('An accepted crop is cancelled through a cancellation request.');
      if (name === 'request_changes' && accepted) throw new BadRequestException('For an accepted crop, send a revised timeline or decline the change.');
      if (name === 'decline_modification' && !accepted) throw new BadRequestException('There is no accepted timeline to keep.');
      if (name === 'reject_proposal' && !accepted) throw new BadRequestException('Ask for changes instead; no timeline has been accepted yet.');
      let activityIds: string[] = [];

      if (name === 'submit') {
        if (checked) {
          plan.assessment = checked.stored;
          plan.needsVerification = checked.evaluated.needsVerification;
        }
        if (dto.overrides) plan.overrides = { ...plan.overrides, ...this.cleanOverrides(dto.overrides) };
        const missing = (plan.assessment.warnings ?? []).filter((w: any) => w.requiresReason && (plan.overrides?.[w.code]?.length ?? 0) < MIN_REASON);
        if (missing.length) throw new BadRequestException(`Give a reason (at least ${MIN_REASON} characters) to continue past: ${missing.map((w: any) => w.title).join('; ')}.`);
        plan.supervisorId = await availableSupervisor(manager, plan.farmerId);
        if (!plan.supervisorId) throw new BadRequestException('You need an available supervisor to submit a plan.');
      }
      if (name === 'approve' || name === 'propose') {
        if (!dto.activities && (accepted || name === 'propose')) throw new BadRequestException('Revise the timeline before sending it.');
        if (dto.activities) {
          const problems = validateActivities(dto.activities);
          if (problems.length) throw new BadRequestException(problems.join(' '));
          const activities = cleanActivities(dto.activities);
          if (accepted) await this.keepRecorded(manager, plan, activities);
          await this.version(manager, plan, name === 'propose' ? 'proposal' : 'supervisor_edit', activities, 'Supervisor', message);
        }
      }
      if ((name === 'request_revision' || name === 'request_cancellation') && !(await availableSupervisor(manager, plan.farmerId))) {
        throw new BadRequestException('Your supervisor is unavailable. Choose another supervisor to continue.');
      }
      if (name === 'request_revision') {
        const current = await manager.findOneBy(PlanVersion, { id: plan.currentVersionId! });
        activityIds = (dto.activityIds ?? []).filter((a) => current!.activities.some((x) => x.id === a));
      }
      if (name === 'accept') {
        const version = await manager.findOneByOrFail(PlanVersion, { id: plan.currentVersionId! });
        if (accepted) await this.keepRecorded(manager, plan, version.activities);
        else await this.land.assertFits(plan.farmerId, await manager.findOneByOrFail(Plot, { id: plan.plotId }), plan.area, plan.id);
        plan.acceptedVersionId = version.id;
      }
      // A declined proposal leaves the accepted timeline exactly as it was.
      if (name === 'reject_proposal' || name === 'decline_modification') plan.currentVersionId = plan.acceptedVersionId;

      plan.status = result.to;
      await manager.save(CropPlan, plan);
      await this.event(manager, plan, action, roleName(user), message, activityIds);
      await this.tell(manager, user, plan, name, message);
    });
    return this.detail(user, id);
  }

  private async tell(manager: EntityManager, user: User, plan: CropPlan, action: PlanAction, message: string | null) {
    const toSupervisor = actorOf(user) === 'farmer';
    const titles: Record<PlanAction, string> = {
      submit: 'Crop plan to review', withdraw: 'Crop plan withdrawn', request_changes: 'Changes requested on your crop plan',
      approve: 'Your crop timeline is ready to review', propose: 'A timeline revision is proposed', accept: 'Crop timeline accepted',
      reject_proposal: 'Timeline revision declined', request_revision: 'Farmer asked for timeline changes',
      decline_modification: 'Timeline change declined', request_cancellation: 'Crop cancellation requested',
      approve_cancellation: 'Crop cancellation approved', decline_cancellation: 'Crop cancellation declined', complete: 'Crop harvested', cancel: 'Crop plan cancelled',
    };
    await notify(manager, toSupervisor ? plan.supervisorId : plan.farmerId, titles[action],
      `${plan.cropName}${toSupervisor ? ` · ${user.name}` : ''}${message ? `: ${message}` : ''}`,
      toSupervisor ? `/supervisor/crop-plans/${plan.id}` : `/farmer/crops/plans/${plan.id}`);
  }

  async progress(user: User, id: number, activityId: string, dto: ProgressDto) {
    await this.db.transaction(async (manager) => {
      const plan = await this.find(manager, user, id, true);
      if (!plan.acceptedVersionId || !LIVE_TIMELINE.includes(plan.status)) throw new BadRequestException('Work is recorded on an accepted, running crop only.');
      const version = await manager.findOneByOrFail(PlanVersion, { id: plan.acceptedVersionId });
      const activity = version.activities.find((a) => a.id === activityId);
      if (!activity) throw new NotFoundException('That activity is not in the accepted timeline.');
      const today = todayIst();
      const from = activity.start;
      for (const value of [dto.actualStart, dto.actualEnd]) {
        if (value && value > today) throw new BadRequestException('Actual dates cannot be in the future.');
        if (value && from && value < from) throw new BadRequestException(`"${activity.title}" starts on ${from}. Actual dates cannot be earlier.`);
      }
      if (dto.done && from && today < from) throw new BadRequestException(`"${activity.title}" can be completed from ${from}.`);
      const row = (await manager.findOneBy(Progress, { planId: id, activityId })) ??
        manager.create(Progress, { planId: id, activityId, actualStart: null, actualEnd: null, actualCost: null, note: null, completedAt: null });
      if (dto.actualStart !== undefined) row.actualStart = dto.actualStart || null;
      if (dto.actualEnd !== undefined) row.actualEnd = dto.actualEnd || null;
      if (dto.actualCost !== undefined) row.actualCost = dto.actualCost;
      if (dto.note !== undefined) row.note = dto.note || null;
      if (dto.done) {
        row.actualStart ??= from && from <= today ? from : today;
        row.actualEnd = dto.actualEnd || row.actualEnd || today;
        row.completedAt ??= new Date();
      } else if (dto.done === false) {
        row.actualEnd = null;
        row.completedAt = null;
      }
      if (row.actualStart && row.actualEnd && row.actualEnd < row.actualStart) throw new BadRequestException('The end date is before the start date.');
      await manager.save(Progress, row);
    });
    return this.detail(user, id);
  }

  async complete(user: User, id: number, dto: CompleteDto) {
    await this.db.transaction(async (manager) => {
      const plan = await this.find(manager, user, id, true);
      const result = nextStatus('complete', plan.status, 'farmer');
      if ('error' in result) throw new BadRequestException(result.error);
      const rows = await manager.findBy(Progress, { planId: id });
      const sowing = dto.actualSowingDate || rows.find((r) => r.activityId === 'sowing')?.actualStart;
      if (!sowing) throw new BadRequestException('Enter the actual sowing date.');
      const today = todayIst();
      if (dto.harvestDate > today || sowing > today) throw new BadRequestException('Dates cannot be in the future.');
      if (dto.harvestDate < sowing) throw new BadRequestException('Harvest cannot be before sowing.');
      const costs = rows.flatMap((r) => (r.actualCost === null ? [] : [r.actualCost]));
      Object.assign(plan, { status: result.to, harvestDate: dto.harvestDate, actualYield: dto.actualYield ?? null, yieldUnit: dto.actualYield === undefined ? null : dto.yieldUnit ?? 'quintal' });
      await manager.save(CropPlan, plan);
      await manager.save(CropHistory, {
        farmerId: plan.farmerId, plotId: plan.plotId, planId: plan.id, cropName: plan.cropName, family: cropById(plan.refCropId).family,
        variety: plan.variety, season: plan.season, sowingDate: sowing, harvestDate: dto.harvestDate, area: plan.area, areaUnit: plan.areaUnit,
        actualCost: costs.length ? costs.reduce((a, b) => a + b, 0) : null, actualYield: plan.actualYield, yieldUnit: plan.yieldUnit,
      });
      await this.event(manager, plan, 'complete', 'Farmer');
      await this.tell(manager, user, plan, 'complete', `harvested on ${dto.harvestDate}`);
    });
    return this.detail(user, id);
  }

  history(farmerId: number) {
    return this.db.manager.find(CropHistory, { where: { farmerId }, order: { harvestDate: 'DESC', id: 'DESC' } });
  }
}
