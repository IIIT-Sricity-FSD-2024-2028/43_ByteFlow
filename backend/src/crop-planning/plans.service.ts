import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectDataSource, InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, In, Repository } from "typeorm";
import { BroadcastGateway } from "../common/gateways/broadcast.gateway";
import { Crop, CropStatus } from "../crops/entities/crop.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { AssessInput, AssessmentService } from "./assessment.service";
import {
  CropHistory,
  CropPlan,
  CropPlanEvent,
  CropPlanProgress,
  CropPlanVersion,
  FarmPlot,
  PlanActivity,
  PlanStatus,
  SoilTest,
} from "./entities/plan.entities";
import { isIsoDate, todayIst } from "./logic/dates";
import { cleanActivities, validateActivities } from "./logic/timeline";
import { ReferenceService } from "./reference.service";
import { FARMER_EDITABLE, PlanAction, PlanActor, STATUS_LABEL, nextStatus } from "./logic/transitions";

const MIN_REASON = 5;
const text = (v: unknown, max = 2000) => String(v ?? "").trim().slice(0, max);

export interface Caller {
  id: number;
  role: string;
}

export interface PlanInput extends AssessInput {
  variety?: string;
  overrides?: Record<string, string>;
  submit?: boolean;
}

@Injectable()
export class PlansService {
  constructor(
    @InjectDataSource() private readonly ds: DataSource,
    @InjectRepository(CropPlan) private readonly plans: Repository<CropPlan>,
    @InjectRepository(CropPlanVersion) private readonly versions: Repository<CropPlanVersion>,
    @InjectRepository(CropPlanEvent) private readonly events: Repository<CropPlanEvent>,
    @InjectRepository(CropPlanProgress) private readonly progress: Repository<CropPlanProgress>,
    @InjectRepository(CropHistory) private readonly historyRepo: Repository<CropHistory>,
    @InjectRepository(Supervision) private readonly supervisions: Repository<Supervision>,
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly assessment: AssessmentService,
    private readonly reference: ReferenceService,
    private readonly notifications: NotificationsService,
    private readonly gateway: BroadcastGateway,
  ) {}

  // ---------- access ----------

  actor(caller: Caller): PlanActor {
    if (caller.role === "Farmer") return "farmer";
    if (caller.role === "Supervisor") return "supervisor";
    throw new ForbiddenException("Only farmers and supervisors use crop plans.");
  }

  /** The farmer's current supervisor (accepted supervision), or null. */
  async supervisorOf(farmerId: number): Promise<number | null> {
    const row = await this.supervisions.findOne({ where: { farmerId, status: "accepted" }, order: { id: "DESC" } });
    return row ? Number(row.supervisorId) : null;
  }

  async supervises(supervisorId: number, farmerId: number): Promise<boolean> {
    return (await this.supervisions.count({ where: { supervisorId, farmerId, status: "accepted" } })) > 0;
  }

  private async load(id: number): Promise<CropPlan> {
    const plan = await this.plans.findOne({ where: { id } });
    if (!plan) throw new NotFoundException("Crop plan not found");
    return plan;
  }

  /** The owning farmer, or the assigned supervisor who still supervises that farmer. */
  async access(caller: Caller, id: number): Promise<{ plan: CropPlan; as: PlanActor }> {
    const plan = await this.load(id);
    const as = this.actor(caller);
    if (as === "farmer" && plan.farmerId === caller.id) return { plan, as };
    if (as === "supervisor" && plan.supervisorId === caller.id && (await this.supervises(caller.id, plan.farmerId))) {
      return { plan, as };
    }
    throw new ForbiddenException(
      as === "farmer" ? "This crop plan belongs to another farmer." : "Only the assigned supervisor can open this crop plan.",
    );
  }

  // ---------- reads ----------

  async list(caller: Caller, query: { status?: string; farmerId?: number } = {}) {
    const as = this.actor(caller);
    const where: any = as === "farmer" ? { farmerId: caller.id } : { supervisorId: caller.id };
    if (as === "supervisor" && query.farmerId) where.farmerId = Number(query.farmerId);
    if (query.status) where.status = In(String(query.status).split(","));
    const rows = await this.plans.find({ where, order: { updatedAt: "DESC" } });
    if (as === "supervisor") {
      const farmerIds = [...new Set(rows.map((p) => p.farmerId))];
      const active = farmerIds.length
        ? await this.supervisions.find({ where: { supervisorId: caller.id, farmerId: In(farmerIds), status: "accepted" } })
        : [];
      const allowed = new Set(active.map((s) => Number(s.farmerId)));
      const farmers = farmerIds.length ? await this.users.find({ where: { id: In(farmerIds) } }) : [];
      const names = new Map(farmers.map((f) => [f.id, f.name]));
      return rows.filter((p) => allowed.has(p.farmerId)).map((p) => ({ ...this.summary(p), farmerName: names.get(p.farmerId) ?? null }));
    }
    return rows.map((p) => this.summary(p));
  }

  summary(p: CropPlan) {
    return {
      id: p.id,
      farmerId: p.farmerId,
      plotId: p.plotId,
      supervisorId: p.supervisorId,
      refCropId: p.refCropId,
      cropName: p.cropName,
      variety: p.variety,
      season: p.season,
      seasonVerified: p.seasonVerified,
      sowingDate: p.sowingDate,
      area: p.area,
      areaUnit: p.areaUnit,
      budget: p.budget,
      status: p.status,
      statusLabel: STATUS_LABEL[p.status],
      needsVerification: p.needsVerification,
      warningCount: (p.assessment?.warnings ?? []).filter((w: any) => w.level === "warning").length,
      currentVersionId: p.currentVersionId,
      acceptedVersionId: p.acceptedVersionId,
      cropId: p.cropId,
      harvestDate: p.harvestDate,
      plannedHarvest: p.assessment?.plannedHarvest ?? null,
      datasetVersion: p.datasetVersion,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  }

  /** One plan with all its versions, events and recorded progress. */
  async detail(caller: Caller, id: number) {
    const { plan } = await this.access(caller, id);
    return this.fullPlan(plan);
  }

  private async fullPlan(plan: CropPlan) {
    const [versions, events, progress, farmer, plot] = await Promise.all([
      this.versions.find({ where: { planId: plan.id }, order: { versionNo: "ASC" } }),
      this.events.find({ where: { planId: plan.id }, order: { id: "ASC" } }),
      this.progress.find({ where: { planId: plan.id } }),
      this.users.findOne({ where: { id: plan.farmerId } }),
      this.ds.getRepository(FarmPlot).findOne({ where: { id: plan.plotId } }),
    ]);
    const profile = farmer?.farmerProfile ?? {};
    return {
      ...this.summary(plan),
      assessment: plan.assessment,
      overrides: plan.overrides,
      actualYield: plan.actualYield,
      yieldUnit: plan.yieldUnit,
      farmer: farmer
        ? {
            id: farmer.id,
            name: farmer.name,
            phone: farmer.phone ?? null,
            location: profile.location ?? null,
            farmArea: profile.farmArea ?? null,
            farmAreaUnit: profile.farmAreaUnit ?? null,
          }
        : null,
      plot,
      versions,
      events,
      progress,
    };
  }

  // ---------- farmer: create / edit ----------

  private requireInputs(input: PlanInput) {
    if (!input?.cropId) throw new BadRequestException("Choose a crop.");
    if (!(Number(input.area) > 0)) throw new BadRequestException("Enter the cultivation area.");
    if (input.budget === undefined || input.budget === null || !(Number(input.budget) >= 0)) {
      throw new BadRequestException("Enter your available budget.");
    }
    if (!isIsoDate(input.sowingDate)) throw new BadRequestException("Choose the intended sowing date.");
  }

  private cleanOverrides(raw: unknown): Record<string, string> {
    const out: Record<string, string> = {};
    if (raw && typeof raw === "object") {
      for (const [code, reason] of Object.entries(raw as Record<string, unknown>)) {
        const r = text(reason, 1000);
        if (/^[A-Z_]{3,40}$/.test(code) && r) out[code] = r;
      }
    }
    return out;
  }

  /** Runs every check and returns what the plan row stores. */
  private async evaluate(farmerId: number, input: PlanInput, planId?: number) {
    this.requireInputs(input);
    const evaluated = await this.assessment.evaluate(farmerId, { ...input, planId });
    if (!evaluated.season) {
      throw new BadRequestException(
        evaluated.seasons.options.length
          ? `Choose a season: ${evaluated.seasons.options.map((o) => o.season).join(", ")}.`
          : "Choose a season.",
      );
    }
    const timeline = this.assessment.buildTimeline(evaluated, input.sowingDate!);
    // `land` describes what is free right now, so it is reported but never stored:
    // it changes with every crop the farmer plans.
    const { refCrop: _c, land: _land, plot, ...assessment } = evaluated;
    return {
      evaluated,
      plot,
      timeline,
      stored: { ...assessment, plot: { id: plot.id, name: plot.name }, plannedHarvest: timeline.harvestEnd, timelineBasis: timeline.basis },
    };
  }

  async create(farmerId: number, input: PlanInput) {
    const { evaluated, plot, timeline, stored } = await this.evaluate(farmerId, input);
    const supervisorId = await this.supervisorOf(farmerId);
    const id = await this.ds.transaction(async (m) => {
      const plan = await m.getRepository(CropPlan).save(
        m.getRepository(CropPlan).create({
          farmerId,
          plotId: plot.id,
          supervisorId,
          refCropId: evaluated.crop.id,
          cropName: evaluated.crop.name,
          variety: text(input.variety, 120) || null,
          season: evaluated.season!,
          seasonVerified: evaluated.seasonVerified,
          sowingDate: input.sowingDate!,
          area: Number(input.area),
          areaUnit: plot.areaUnit,
          budget: Number(input.budget),
          status: "draft",
          assessment: stored,
          overrides: this.cleanOverrides(input.overrides),
          needsVerification: evaluated.needsVerification,
          datasetVersion: evaluated.datasetVersion,
        }),
      );
      const version = await this.addVersion(m, plan, "generated", timeline.activities, { id: farmerId, role: "Farmer" }, null);
      await this.addEvent(m, plan, null, "draft", "created", { id: farmerId, role: "Farmer" }, null, [], version.id);
      return plan.id;
    });
    if (input.submit) return this.submit(farmerId, id, { overrides: input.overrides });
    return this.fullPlan(await this.load(id));
  }

  async update(farmerId: number, id: number, input: Partial<PlanInput>) {
    const plan = await this.load(id);
    if (plan.farmerId !== farmerId) throw new ForbiddenException("This crop plan belongs to another farmer.");
    if (!FARMER_EDITABLE.includes(plan.status)) {
      throw new BadRequestException(`The plan cannot be edited while it is "${STATUS_LABEL[plan.status]}".`);
    }
    const merged: PlanInput = {
      cropId: plan.refCropId,
      plotId: plan.plotId,
      area: plan.area,
      budget: plan.budget,
      sowingDate: plan.sowingDate,
      season: plan.season,
      variety: plan.variety ?? undefined,
      ...input,
    };
    const { evaluated, plot, timeline, stored } = await this.evaluate(farmerId, merged, plan.id);
    await this.ds.transaction(async (m) => {
      Object.assign(plan, {
        plotId: plot.id,
        refCropId: evaluated.crop.id,
        cropName: evaluated.crop.name,
        variety: text(merged.variety, 120) || null,
        season: evaluated.season!,
        seasonVerified: evaluated.seasonVerified,
        sowingDate: merged.sowingDate!,
        area: Number(merged.area),
        areaUnit: plot.areaUnit,
        budget: Number(merged.budget),
        assessment: stored,
        overrides: input.overrides !== undefined ? this.cleanOverrides(input.overrides) : plan.overrides,
        needsVerification: evaluated.needsVerification,
        datasetVersion: evaluated.datasetVersion,
      });
      await m.getRepository(CropPlan).save(plan);
      const version = await this.addVersion(m, plan, "generated", timeline.activities, { id: farmerId, role: "Farmer" }, "Regenerated after the farmer edited the plan");
      await this.addEvent(m, plan, plan.status, plan.status, "edited", { id: farmerId, role: "Farmer" }, null, [], version.id);
    });
    if (input.submit) return this.submit(farmerId, id, { overrides: input.overrides });
    return this.fullPlan(await this.load(id));
  }

  async remove(farmerId: number, id: number) {
    const plan = await this.load(id);
    if (plan.farmerId !== farmerId) throw new ForbiddenException("This crop plan belongs to another farmer.");
    if (plan.status !== "draft") throw new BadRequestException("Only a draft can be deleted. Cancel the plan instead.");
    await this.plans.delete(id);
    return { id };
  }

  // ---------- workflow ----------

  private missingReasons(plan: CropPlan): string[] {
    return (plan.assessment?.warnings ?? [])
      .filter((w: any) => w.requiresReason)
      .filter((w: any) => text(plan.overrides?.[w.code]).length < MIN_REASON)
      .map((w: any) => w.title);
  }

  async submit(farmerId: number, id: number, body: { overrides?: Record<string, string> } = {}) {
    const plan = await this.load(id);
    if (plan.farmerId !== farmerId) throw new ForbiddenException("This crop plan belongs to another farmer.");
    const to = this.transition("submit", plan.status, "farmer");
    if (body.overrides) plan.overrides = { ...plan.overrides, ...this.cleanOverrides(body.overrides) };

    // Re-check against today's reference data and date; the timeline version is kept.
    const { evaluated, plot, stored } = await this.evaluate(
      farmerId,
      {
        cropId: plan.refCropId,
        plotId: plan.plotId,
        area: plan.area,
        budget: plan.budget,
        sowingDate: plan.sowingDate,
        season: plan.season,
      },
      plan.id,
    );
    plan.assessment = { ...stored, plannedHarvest: plan.assessment?.plannedHarvest ?? stored.plannedHarvest };
    plan.needsVerification = evaluated.needsVerification;
    plan.datasetVersion = evaluated.datasetVersion;
    void plot;

    const missing = this.missingReasons(plan);
    if (missing.length) {
      throw new BadRequestException(`Give a reason (at least ${MIN_REASON} characters) to continue past: ${missing.join("; ")}.`);
    }
    const supervisorId = await this.supervisorOf(farmerId);
    if (!supervisorId) throw new BadRequestException("You have no supervisor yet. Request a supervisor before submitting a crop plan.");
    plan.supervisorId = supervisorId;
    const from = plan.status;
    await this.ds.transaction(async (m) => {
      plan.status = to;
      await m.getRepository(CropPlan).save(plan);
      await this.addEvent(m, plan, from, to, from === "draft" ? "submitted" : "resubmitted", { id: farmerId, role: "Farmer" }, null, [], plan.currentVersionId);
    });
    await this.notify(supervisorId, plan, from === "draft" ? "New crop plan to verify" : "Crop plan resubmitted", "supervisor",
      `${await this.farmerName(farmerId)} submitted a ${plan.cropName} plan (${plan.season}, sowing ${plan.sowingDate}).`);
    return this.fullPlan(plan);
  }

  async withdraw(farmerId: number, id: number, body: { reason?: string } = {}) {
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    const to = this.transition("withdraw", plan.status, "farmer");
    const reason = text(body?.reason) || null;
    return this.move(plan, to, "withdrawn", { id: farmerId, role: "Farmer" }, reason, [], plan.currentVersionId,
      plan.supervisorId
        ? {
            userId: plan.supervisorId,
            who: "supervisor",
            title: "Crop plan withdrawn",
            body: `${await this.farmerName(farmerId)} withdrew the ${plan.cropName} plan before approval.`,
          }
        : null,
    );
  }

  async requestChanges(supervisorId: number, id: number, body: { message?: string }) {
    const message = text(body?.message);
    if (message.length < MIN_REASON) throw new BadRequestException("Tell the farmer what to change.");
    const { plan } = await this.access({ id: supervisorId, role: "Supervisor" }, id);
    if (plan.status === "revision_requested" && plan.cropId) {
      throw new BadRequestException("Use the active modification decision for this crop.");
    }
    const to = this.transition("request_changes", plan.status, "supervisor");
    return this.move(plan, to, "changes_requested", { id: supervisorId, role: "Supervisor" }, message, [], plan.currentVersionId, {
      userId: plan.farmerId,
      who: "farmer",
      title: "Changes requested on your crop plan",
      body: message,
    });
  }

  /** "Approve and send" (no activities) or "Edit and send" (activities = the revised timeline). */
  async approve(supervisorId: number, id: number, body: { activities?: unknown; comment?: string }) {
    const { plan } = await this.access({ id: supervisorId, role: "Supervisor" }, id);
    const to = this.transition("approve", plan.status, "supervisor");
    const comment = text(body?.comment) || null;
    const caller = { id: supervisorId, role: "Supervisor" };
    const activeModification = plan.status === "revision_requested" && Boolean(plan.cropId);
    if (activeModification && body?.activities === undefined) {
      throw new BadRequestException("Revise the affected timeline activities before sending them for acceptance.");
    }
    let versionId = plan.currentVersionId;
    let action = "approved";
    const from = plan.status;
    await this.ds.transaction(async (m) => {
      if (body?.activities !== undefined) {
        const problems = validateActivities(body.activities);
        if (problems.length) throw new BadRequestException(problems.join(" "));
        const activities = cleanActivities(body.activities as any[]);
        if (activeModification) await this.assertCompletedActivitiesPreserved(m, plan, activities);
        const version = await this.addVersion(m, plan, "supervisor_edit", activities, caller, comment);
        versionId = version.id;
        action = "edited_and_sent";
      }
      plan.status = to;
      await m.getRepository(CropPlan).save(plan);
      await this.addEvent(m, plan, from, to, action, caller, comment, [], versionId);
    });
    await this.notify(plan.farmerId, plan, action === "approved" ? "Your crop timeline is verified" : "Your crop timeline was revised", "farmer",
      `${plan.cropName}: review the timeline and accept it or ask for changes.${comment ? ` Supervisor: ${comment}` : ""}`);
    return this.fullPlan(plan);
  }

  async accept(farmerId: number, id: number) {
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    const to = this.transition("accept", plan.status, "farmer");
    const version = await this.versions.findOne({ where: { id: plan.currentVersionId ?? 0 } });
    if (!version) throw new BadRequestException("The plan has no timeline to accept.");
    const plot = await this.ds.getRepository(FarmPlot).findOne({ where: { id: plan.plotId } });
    const harvest = version.activities.find((a) => a.id === "harvest");
    await this.ds.transaction(async (m) => {
      const progress = await m.getRepository(CropPlanProgress).find({ where: { planId: plan.id } });
      const cropRepository = m.getRepository(Crop);
      let crop: Crop;
      if (plan.cropId) {
        const existingCrop = await cropRepository.findOne({ where: { id: plan.cropId } });
        if (!existingCrop) throw new BadRequestException("The crop linked to this plan no longer exists.");
        const completedIds = new Set([
          ...progress.filter((row) => row.completedAt).map((row) => row.activityId),
          ...(existingCrop.timeline || []).filter((activity: any) => activity.status === "completed").map((activity: any) => String(activity.id)),
        ]);
        existingCrop.harvestDate = harvest?.end ?? existingCrop.harvestDate;
        existingCrop.timeline = version.activities.map((activity) => ({
          id: activity.id,
          type: activity.type,
          title: activity.title,
          date: activity.start,
          endDate: activity.end,
          description: activity.description,
          status: completedIds.has(activity.id) ? "completed" : "pending",
        }));
        existingCrop.timelineStatus = "confirmed";
        existingCrop.timelineConfirmedBy = plan.supervisorId ?? undefined;
        existingCrop.timelineConfirmedAt = new Date().toISOString();
        crop = await cropRepository.save(existingCrop);
      } else {
        crop = await cropRepository.save(
          cropRepository.create({
            name: plan.cropName,
            variety: plan.variety ?? undefined,
            area: plan.area,
            field: plot?.name,
            season: plan.season,
            sowingDate: plan.sowingDate,
            harvestDate: harvest?.end ?? undefined,
            status: CropStatus.PLANNED,
            irrigationType: plot?.irrigation ?? undefined,
            soilType: plot?.soilType ?? undefined,
            estimatedBudget: plan.budget,
            expectedYield: 0, // the legacy column's "not estimated" value; no sourced data estimates yield
            createdBy: plan.farmerId,
            assignedSupervisorId: plan.supervisorId ?? undefined,
            timeline: version.activities.map((activity) => ({
              id: activity.id,
              type: activity.type,
              title: activity.title,
              date: activity.start,
              endDate: activity.end,
              description: activity.description,
              status: "pending",
            })),
            timelineStatus: "confirmed",
            timelineConfirmedBy: plan.supervisorId ?? undefined,
            timelineConfirmedAt: new Date().toISOString(),
            planId: plan.id,
          }),
        );
        plan.cropId = crop.id;
      }
      plan.acceptedVersionId = version.id;
      plan.status = to;
      await m.getRepository(CropPlan).save(plan);
      await this.addEvent(m, plan, "pending_farmer", to, "accepted", { id: farmerId, role: "Farmer" }, null, [], version.id);
    });
    if (plan.supervisorId) {
      await this.notify(plan.supervisorId, plan, "Crop timeline accepted", "supervisor", `${await this.farmerName(farmerId)} accepted the ${plan.cropName} timeline. The plan is active.`);
    }
    return this.fullPlan(plan);
  }

  async requestRevision(farmerId: number, id: number, body: { message?: string; activityIds?: string[] }) {
    const message = text(body?.message);
    if (message.length < MIN_REASON) throw new BadRequestException("Explain what should change.");
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    const to = this.transition("request_revision", plan.status, "farmer");
    const version = await this.versions.findOne({ where: { id: plan.currentVersionId ?? 0 } });
    const known = new Set(version?.activities.map((a) => a.id) ?? []);
    const activityIds = Array.isArray(body?.activityIds) ? body.activityIds.map(String).filter((a) => known.has(a)) : [];
    return this.move(plan, to, "revision_requested", { id: farmerId, role: "Farmer" }, message, activityIds, plan.currentVersionId, plan.supervisorId
      ? { userId: plan.supervisorId, who: "supervisor", title: "Farmer asked for timeline changes", body: `${plan.cropName}: ${message}` }
      : null);
  }

  async declineModification(supervisorId: number, id: number, body: { reason?: string }) {
    const reason = text(body?.reason);
    if (reason.length < MIN_REASON) throw new BadRequestException("Explain why the modification cannot be approved.");
    const { plan } = await this.access({ id: supervisorId, role: "Supervisor" }, id);
    if (!plan.cropId) throw new BadRequestException("This is not a request to modify an active crop.");
    const to = this.transition("decline_modification", plan.status, "supervisor");
    return this.move(plan, to, "modification_declined", { id: supervisorId, role: "Supervisor" }, reason, [], plan.currentVersionId, {
      userId: plan.farmerId,
      who: "farmer",
      title: "Crop modification request declined",
      body: `${plan.cropName}: ${reason}`,
    });
  }

  async requestCancellation(farmerId: number, id: number, body: { reason?: string }) {
    const reason = text(body?.reason);
    if (reason.length < MIN_REASON) throw new BadRequestException("Give a reason for cancelling.");
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    const to = this.transition("request_cancellation", plan.status, "farmer");
    return this.move(plan, to, "cancellation_requested", { id: farmerId, role: "Farmer" }, reason, [], plan.acceptedVersionId, plan.supervisorId
      ? {
          userId: plan.supervisorId,
          who: "supervisor",
          title: "Farmer requested crop cancellation",
          body: `${plan.cropName}: ${reason}`,
        }
      : null);
  }

  async approveCancellation(supervisorId: number, id: number) {
    const { plan } = await this.access({ id: supervisorId, role: "Supervisor" }, id);
    const to = this.transition("approve_cancellation", plan.status, "supervisor");
    await this.ds.transaction(async (m) => {
      plan.status = to;
      if (plan.cropId) {
        const cropRepository = m.getRepository(Crop);
        const crop = await cropRepository.findOne({ where: { id: plan.cropId } });
        if (crop) {
          const progress = await m.getRepository(CropPlanProgress).find({ where: { planId: plan.id } });
          const version = await m.getRepository(CropPlanVersion).findOne({ where: { id: plan.acceptedVersionId ?? 0 } });
          const completedIds = new Set([
            ...progress.filter((row) => row.completedAt).map((row) => row.activityId),
            ...(crop.timeline || []).filter((activity: any) => activity.status === "completed").map((activity: any) => String(activity.id)),
          ]);
          if (version) {
            crop.timeline = version.activities.map((activity) => ({
              id: activity.id,
              type: activity.type,
              title: activity.title,
              date: activity.start,
              endDate: activity.end,
              description: activity.description,
              status: completedIds.has(activity.id) ? "completed" : "cancelled",
            }));
          } else {
            crop.timeline = (crop.timeline || []).map((activity: any) => ({
              ...activity,
              status: activity.status === "completed" || completedIds.has(String(activity.id)) ? "completed" : "cancelled",
            }));
          }
          crop.timelineStatus = "cancelled";
          await cropRepository.save(crop);
        }
      }
      await m.getRepository(CropPlan).save(plan);
      await this.addEvent(m, plan, "cancellation_requested", to, "cancellation_approved", { id: supervisorId, role: "Supervisor" }, null, [], plan.acceptedVersionId);
    });
    await this.notify(plan.farmerId, plan, "Crop cancellation approved", "farmer", `${plan.cropName}: your supervisor approved the cancellation. Completed activities and expenses were preserved.`);
    return this.fullPlan(plan);
  }

  async declineCancellation(supervisorId: number, id: number, body: { reason?: string }) {
    const reason = text(body?.reason);
    if (reason.length < MIN_REASON) throw new BadRequestException("Explain why the crop must remain active.");
    const { plan } = await this.access({ id: supervisorId, role: "Supervisor" }, id);
    const to = this.transition("decline_cancellation", plan.status, "supervisor");
    return this.move(plan, to, "cancellation_declined", { id: supervisorId, role: "Supervisor" }, reason, [], plan.acceptedVersionId, {
      userId: plan.farmerId,
      who: "farmer",
      title: "Crop cancellation request declined",
      body: `${plan.cropName}: ${reason}`,
    });
  }

  async cancel(caller: Caller, id: number, body: { reason?: string }) {
    const reason = text(body?.reason);
    if (reason.length < MIN_REASON) throw new BadRequestException("Give a reason for cancelling.");
    const { plan, as } = await this.access(caller, id);
    if (plan.status === "revision_requested" && plan.cropId) {
      throw new BadRequestException("Active crops must use the cancellation request and approval workflow.");
    }
    const to = this.transition("cancel", plan.status, as);
    const other = as === "farmer" ? plan.supervisorId : plan.farmerId;
    const result = await this.move(plan, to, "cancelled", caller, reason, [], plan.currentVersionId, other
      ? { userId: other, who: as === "farmer" ? "supervisor" : "farmer", title: "Crop plan cancelled", body: `${plan.cropName}: ${reason}` }
      : null);
    return result;
  }

  async updateProgress(farmerId: number, id: number, activityId: string, body: any) {
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    if (plan.status !== "active") throw new BadRequestException("Progress can be recorded only on an active plan.");
    const version = await this.versions.findOne({ where: { id: plan.acceptedVersionId ?? 0 } });
    const activity = version?.activities.find((a) => a.id === activityId);
    if (!activity) throw new NotFoundException("That activity is not in the accepted timeline.");
    const today = todayIst();
    /** The dates the plan allots to this task. */
    const allottedStart = isIsoDate(activity.start) ? activity.start : null;
    for (const field of ["actualStart", "actualEnd"]) {
      if (body?.[field] !== undefined && body[field] !== null && body[field] !== "") {
        if (!isIsoDate(body[field])) throw new BadRequestException("Enter valid dates.");
        if (body[field] > today) throw new BadRequestException("Actual dates cannot be in the future.");
        if (allottedStart && body[field] < allottedStart) {
          throw new BadRequestException(`"${activity.title}" is allotted ${allottedStart}. Actual dates cannot be before that date.`);
        }
      }
    }
    if (body?.done === true && allottedStart && today < allottedStart) {
      throw new BadRequestException(`"${activity.title}" is allotted ${allottedStart}. You can mark it completed only from that date.`);
    }
    if (isIsoDate(body?.actualStart) && isIsoDate(body?.actualEnd) && body.actualEnd < body.actualStart) {
      throw new BadRequestException("The end date is before the start date.");
    }
    if (body?.actualCost !== undefined && body.actualCost !== null && body.actualCost !== "" && !(Number(body.actualCost) >= 0)) {
      throw new BadRequestException("Actual cost must be 0 or more.");
    }
    const row = (await this.progress.findOne({ where: { planId: id, activityId } })) ?? this.progress.create({ planId: id, activityId });
    const pick = (v: any) => (v === "" ? null : v);
    if (body.actualStart !== undefined) row.actualStart = pick(body.actualStart);
    if (body.actualEnd !== undefined) row.actualEnd = pick(body.actualEnd);
    if (body.actualCost !== undefined) row.actualCost = pick(body.actualCost) === null ? null : Number(body.actualCost);
    if (body.note !== undefined) row.note = text(body.note, 500) || null;
    if (body.done === true) {
      if (!row.actualStart) row.actualStart = allottedStart ?? today;
      if (!row.completedAt) {
        row.actualEnd = today;
        row.completedAt = new Date();
      }
    } else if (body.done === false) {
      row.actualEnd = null;
      row.completedAt = null;
    }
    const saved = await this.progress.save(row);
    if (activityId === "sowing" && saved.completedAt && plan.cropId) {
      await this.ds.getRepository(Crop).update(plan.cropId, { status: CropStatus.GROWING, sowingDate: saved.actualStart ?? plan.sowingDate });
    }
    this.gateway.notifyUser?.(plan.supervisorId ?? 0, "crop-plans:change", { id });
    return saved;
  }

  async complete(farmerId: number, id: number, body: any) {
    const { plan } = await this.access({ id: farmerId, role: "Farmer" }, id);
    const to = this.transition("complete", plan.status, "farmer");
    const today = todayIst();
    const sowing = await this.progress.findOne({ where: { planId: id, activityId: "sowing" } });
    const actualSowing = body?.actualSowingDate || sowing?.actualStart || null;
    if (!isIsoDate(actualSowing)) throw new BadRequestException("Enter the actual sowing date.");
    if (!isIsoDate(body?.harvestDate)) throw new BadRequestException("Enter the actual harvest date.");
    if (body.harvestDate > today || actualSowing > today) throw new BadRequestException("Dates cannot be in the future.");
    if (body.harvestDate < actualSowing) throw new BadRequestException("Harvest cannot be before sowing.");
    let actualYield: number | null = null;
    if (body.actualYield !== undefined && body.actualYield !== null && body.actualYield !== "") {
      actualYield = Number(body.actualYield);
      if (!(actualYield >= 0)) throw new BadRequestException("Yield must be 0 or more.");
    }
    const rows = await this.progress.find({ where: { planId: id } });
    const costs = rows.map((r) => r.actualCost).filter((c): c is number => c !== null && c !== undefined);
    const soil = await this.ds.getRepository(SoilTest).findOne({ where: { plotId: plan.plotId }, order: { testedOn: "DESC", id: "DESC" } });
    const crop = await this.reference.crop(plan.refCropId).catch(() => null);

    await this.ds.transaction(async (m) => {
      plan.status = to;
      plan.harvestDate = body.harvestDate;
      plan.actualYield = actualYield;
      plan.yieldUnit = actualYield !== null ? text(body.yieldUnit, 20) || "quintal" : null;
      await m.getRepository(CropPlan).save(plan);
      const exists = await m.getRepository(CropHistory).findOne({ where: { planId: plan.id } });
      if (!exists) {
        await m.getRepository(CropHistory).save(
          m.getRepository(CropHistory).create({
            farmerId: plan.farmerId,
            plotId: plan.plotId,
            planId: plan.id,
            refCropId: plan.refCropId,
            cropName: plan.cropName,
            family: crop?.family ?? null,
            variety: plan.variety,
            season: plan.season,
            sowingDate: actualSowing,
            harvestDate: body.harvestDate,
            area: plan.area,
            actualCost: costs.length ? costs.reduce((a, b) => a + b, 0) : null,
            actualYield,
            yieldUnit: plan.yieldUnit,
            soilTestId: soil?.id ?? null,
            source: "plan",
            status: "completed",
          }),
        );
      }
      if (plan.cropId) {
        await m.getRepository(Crop).update(plan.cropId, {
          status: CropStatus.HARVESTED,
          harvestDate: body.harvestDate,
          sowingDate: actualSowing,
        });
      }
      await this.addEvent(m, plan, "active", to, "completed", { id: farmerId, role: "Farmer" }, null, [], plan.acceptedVersionId);
    });
    if (plan.supervisorId) {
      await this.notify(plan.supervisorId, plan, "Crop cycle completed", "supervisor", `${await this.farmerName(farmerId)} harvested ${plan.cropName} on ${body.harvestDate}.`);
    }
    return this.fullPlan(plan);
  }

  // ---------- reports ----------

  async history(caller: Caller, query: { farmerId?: number; plotId?: number }) {
    const as = this.actor(caller);
    let farmerId = caller.id;
    if (as === "supervisor") {
      farmerId = Number(query.farmerId);
      if (!farmerId || !(await this.supervises(caller.id, farmerId))) throw new ForbiddenException("You do not supervise this farmer.");
    }
    return this.historyRepo.find({
      where: query.plotId ? { farmerId, plotId: Number(query.plotId) } : { farmerId },
      order: { harvestDate: "DESC", id: "DESC" },
    });
  }

  /** Supervisor report: every plan, version, event, soil test and history row of one farmer. */
  async farmerReport(supervisorId: number, farmerId: number) {
    if (!(await this.supervises(supervisorId, farmerId))) throw new ForbiddenException("You do not supervise this farmer.");
    const farmer = await this.users.findOne({ where: { id: farmerId } });
    if (!farmer) throw new NotFoundException("Farmer not found");
    const plans = await this.plans.find({ where: { farmerId }, order: { sowingDate: "DESC", id: "DESC" } });
    const ids = plans.map((p) => p.id);
    const [versions, events, progress, plots, soilTests, history] = await Promise.all([
      ids.length ? this.versions.find({ where: { planId: In(ids) }, order: { versionNo: "ASC" } }) : [],
      ids.length ? this.events.find({ where: { planId: In(ids) }, order: { id: "ASC" } }) : [],
      ids.length ? this.progress.find({ where: { planId: In(ids) } }) : [],
      this.ds.getRepository(FarmPlot).find({ where: { farmerId }, order: { id: "ASC" } }),
      this.ds.getRepository(SoilTest).find({ where: { farmerId }, order: { testedOn: "DESC" } }),
      this.historyRepo.find({ where: { farmerId }, order: { harvestDate: "DESC", id: "DESC" } }),
    ]);
    const profile = farmer.farmerProfile ?? {};
    return {
      farmer: { id: farmer.id, name: farmer.name, phone: farmer.phone ?? null, location: profile.location ?? null },
      plots,
      soilTests,
      history,
      plans: plans.map((p) => {
        const planVersions = versions.filter((v) => v.planId === p.id);
        const planProgress = progress.filter((r) => r.planId === p.id);
        const accepted = planVersions.find((v) => v.id === p.acceptedVersionId) ?? null;
        const actualCosts = planProgress.map((r) => r.actualCost).filter((c): c is number => c !== null);
        const plannedCosts = (accepted ?? planVersions[planVersions.length - 1])?.activities
          .map((a) => a.estimatedCost)
          .filter((c): c is number => c !== null) ?? [];
        return {
          ...this.summary(p),
          assessment: p.assessment,
          overrides: p.overrides,
          actualYield: p.actualYield,
          yieldUnit: p.yieldUnit,
          versions: planVersions,
          events: events.filter((e) => e.planId === p.id),
          progress: planProgress,
          originalVersion: planVersions[0] ?? null,
          acceptedVersion: accepted,
          plannedCost: plannedCosts.length ? plannedCosts.reduce((a, b) => a + b, 0) : null,
          actualCost: actualCosts.length ? actualCosts.reduce((a, b) => a + b, 0) : null,
          progressPercent: accepted?.activities.length
            ? Math.round((planProgress.filter((r) => r.completedAt).length / accepted.activities.length) * 100)
            : null,
        };
      }),
    };
  }

  // ---------- helpers ----------

  private async assertCompletedActivitiesPreserved(m: EntityManager, plan: CropPlan, revisedActivities: PlanActivity[]) {
    const [acceptedVersion, progress, crop] = await Promise.all([
      m.getRepository(CropPlanVersion).findOne({ where: { id: plan.acceptedVersionId ?? 0 } }),
      m.getRepository(CropPlanProgress).find({ where: { planId: plan.id } }),
      plan.cropId ? m.getRepository(Crop).findOne({ where: { id: plan.cropId } }) : Promise.resolve(null),
    ]);
    const activitiesWithProgress = new Set(
      progress
        .filter((row) => row.completedAt || row.actualStart || row.actualEnd || row.actualCost !== null || row.note)
        .map((row) => row.activityId),
    );
    const completedIds = new Set([
      ...progress.filter((row) => row.completedAt).map((row) => row.activityId),
      ...(crop?.timeline || []).filter((activity: any) => activity.status === "completed").map((activity: any) => String(activity.id)),
    ]);
    const previousById = new Map((acceptedVersion?.activities ?? []).map((activity) => [activity.id, activity]));
    const revisedById = new Map(revisedActivities.map((activity) => [activity.id, activity]));
    for (const activityId of activitiesWithProgress) {
      if (!revisedById.has(activityId)) {
        throw new BadRequestException(`Keep "${previousById.get(activityId)?.title ?? activityId}" in the revised timeline because it has recorded progress or expenses.`);
      }
    }
    const immutableFields: (keyof PlanActivity)[] = [
      "type",
      "title",
      "description",
      "start",
      "end",
      "resources",
      "estimatedCost",
      "actions",
      "basis",
    ];
    for (const activityId of completedIds) {
      const previous = previousById.get(activityId);
      const revised = revisedById.get(activityId);
      if (!previous || !revised || immutableFields.some((field) => JSON.stringify(previous[field]) !== JSON.stringify(revised[field]))) {
        throw new BadRequestException(`Completed activity "${previous?.title ?? activityId}" cannot be removed or changed.`);
      }
    }
  }

  private transition(action: PlanAction, from: PlanStatus, actor: PlanActor): PlanStatus {
    const result = nextStatus(action, from, actor);
    if ("error" in result) throw new BadRequestException(result.error);
    return result.to;
  }

  private async move(
    plan: CropPlan,
    to: PlanStatus,
    action: string,
    caller: Caller,
    message: string | null,
    activityIds: string[],
    versionId: number | null,
    notice: { userId: number; who: "farmer" | "supervisor"; title: string; body: string } | null,
  ) {
    const from = plan.status;
    await this.ds.transaction(async (m) => {
      plan.status = to;
      await m.getRepository(CropPlan).save(plan);
      await this.addEvent(m, plan, from, to, action, caller, message, activityIds, versionId);
    });
    if (notice) await this.notify(notice.userId, plan, notice.title, notice.who, notice.body);
    return this.fullPlan(plan);
  }

  private async addVersion(m: EntityManager, plan: CropPlan, kind: CropPlanVersion["kind"], activities: PlanActivity[], caller: Caller, comment: string | null) {
    const repo = m.getRepository(CropPlanVersion);
    const last = await repo.findOne({ where: { planId: plan.id }, order: { versionNo: "DESC" } });
    const version = await repo.save(
      repo.create({
        planId: plan.id,
        versionNo: (last?.versionNo ?? 0) + 1,
        kind,
        activities,
        authorId: caller.id,
        authorRole: caller.role,
        comment,
        datasetVersion: plan.datasetVersion,
      }),
    );
    plan.currentVersionId = version.id;
    await m.getRepository(CropPlan).update(plan.id, { currentVersionId: version.id });
    return version;
  }

  private addEvent(
    m: EntityManager,
    plan: CropPlan,
    from: string | null,
    to: string,
    action: string,
    caller: Caller,
    message: string | null,
    activityIds: string[],
    versionId: number | null,
  ) {
    return m.getRepository(CropPlanEvent).save(
      m.getRepository(CropPlanEvent).create({
        planId: plan.id,
        fromStatus: from,
        toStatus: to,
        action,
        actorId: caller.id,
        actorRole: caller.role,
        message,
        activityIds,
        versionId,
      }),
    );
  }

  private async farmerName(id: number) {
    return (await this.users.findOne({ where: { id } }))?.name || "A farmer";
  }

  private async notify(userId: number, plan: CropPlan, title: string, who: "farmer" | "supervisor", body: string) {
    await this.notifications.create({
      userId,
      type: "crop_plan",
      title,
      body,
      link: who === "farmer" ? `/farmer/crop-plans/${plan.id}` : `/supervisor/crop-plans/${plan.id}`,
    } as any);
    this.gateway.notifyUser?.(userId, "crop-plans:change", { id: plan.id, status: plan.status });
  }
}
