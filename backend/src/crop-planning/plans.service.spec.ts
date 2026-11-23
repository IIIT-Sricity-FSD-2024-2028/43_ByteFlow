import { DataSource } from "typeorm";
import { Crop } from "../crops/entities/crop.entity";
import { Notification } from "../notifications/entities/notification.entity";
import { NotificationsService } from "../notifications/notifications.service";
import { Supervision } from "../supervisions/entities/supervision.entity";
import { User } from "../users/entities/user.entity";
import { createTestDataSource, resetTestDatabase } from "../testing/test-db";
import { AssessmentService } from "./assessment.service";
import {
  CropHistory,
  CropPlan,
  CropPlanEvent,
  CropPlanProgress,
  CropPlanVersion,
  FarmPlot,
  SoilTest,
} from "./entities/plan.entities";
import { RefCultivationCost } from "./entities/reference.entities";
import { addDays, todayIst } from "./logic/dates";
import { PlansService } from "./plans.service";
import { PlotsService } from "./plots.service";
import { ReferenceService } from "./reference.service";

/** The next date on or after tomorrow with this month and day. */
function next(md: string): string {
  const today = todayIst();
  const year = Number(today.slice(0, 4));
  const candidate = `${year}-${md}`;
  return candidate > today ? candidate : `${year + 1}-${md}`;
}

describe("Crop planning (database)", () => {
  let ds: DataSource;
  let reference: ReferenceService;
  let plots: PlotsService;
  let assessment: AssessmentService;
  let plans: PlansService;
  let farmer: User;
  let otherFarmer: User;
  let supervisor: User;
  let stranger: User;
  const gateway = { notifyUser: jest.fn() };

  const farmerCaller = () => ({ id: farmer.id, role: "Farmer" });
  const supervisorCaller = () => ({ id: supervisor.id, role: "Supervisor" });
  const kuruvai = () => ({ cropId: "rice", area: 2, budget: 40000, sowingDate: next("06-15"), season: "Kuruvai" });

  beforeAll(async () => {
    ds = createTestDataSource();
    await ds.initialize();
    const users = ds.getRepository(User);
    const notifications = new NotificationsService(ds.getRepository(Notification), users);
    reference = new ReferenceService(ds);
    plots = new PlotsService(
      ds.getRepository(FarmPlot),
      ds.getRepository(SoilTest),
      ds.getRepository(CropPlan),
      ds.getRepository(CropHistory),
      users,
    );
    assessment = new AssessmentService(reference, plots, users, ds.getRepository(CropHistory));
    plans = new PlansService(
      ds,
      ds.getRepository(CropPlan),
      ds.getRepository(CropPlanVersion),
      ds.getRepository(CropPlanEvent),
      ds.getRepository(CropPlanProgress),
      ds.getRepository(CropHistory),
      ds.getRepository(Supervision),
      users,
      assessment,
      reference,
      notifications,
      gateway as any,
    );
  });

  afterAll(async () => {
    await ds.destroy();
  });

  beforeEach(async () => {
    await resetTestDatabase(ds);
    jest.clearAllMocks();
    await reference.ensureLoaded({ crops: [], calendars: [], costs: [] });
    const add = (name: string, role: string, extra = {}) =>
      ds.getRepository(User).save({ name, role, email: `${name}@spec.local`, status: "active", ...extra } as any) as Promise<User>;
    const profile = (district: string) => ({
      location: { villageTown: "Village", district, state: "Tamil Nadu", pinCode: "613001" },
      farmArea: "10",
      farmAreaUnit: "Acres",
      soilType: "Clay",
      irrigationSource: "Canal",
    });
    farmer = await add("farmer", "Farmer", { farmerProfile: profile("Thanjavur") });
    otherFarmer = await add("other", "Farmer", { farmerProfile: profile("Salem") });
    supervisor = await add("supervisor", "Supervisor");
    stranger = await add("stranger", "Supervisor");
    await ds.getRepository(Supervision).save({ farmerId: farmer.id, supervisorId: supervisor.id, status: "accepted" } as any);
  });

  describe("reference data and assessment", () => {
    it("loads the dataset once per version", async () => {
      expect((await reference.ensureLoaded({ crops: [], calendars: [], costs: [] })).loaded).toBe(false);
      expect((await reference.meta()).counts.calendars).toBeGreaterThanOrEqual(20);
    });

    it("loads imported CSV rows as a new dataset version", async () => {
      const imported = {
        crops: [],
        calendars: [{
          cropId: "turmeric", level: "state" as const, state: "Tamil Nadu", districts: [], excludeDistricts: [], season: "Spec season",
          sowStart: "05-01", sowEnd: "06-30", durationText: null, waterRegime: null, variety: null, provisional: false, note: null,
          sourceTitle: "Spec source", sourceUrl: "https://example.test", verifiedOn: "2026-11-23",
        }],
        costs: [],
      };
      const loaded = await reference.ensureLoaded(imported);
      expect(loaded.version).toMatch(/\+[0-9a-f]{8}$/);
      expect(await reference.version()).toBe(loaded.version);
      const result = await assessment.assess(farmer.id, { cropId: "turmeric" });
      expect(result.seasons.options.map((o) => o.season)).toEqual(["Spec season"]);
      expect(result.seasons.locked).toBe(true);
    });

    it("creates a default plot from the farm profile", async () => {
      const [plot] = await plots.list(farmer.id);
      expect(plot).toMatchObject({ name: "Main farm", area: 10, irrigation: "Canal", isDefault: true });
      expect(await plots.list(farmer.id)).toHaveLength(1);
    });

    it("detects the farmer's regional seasons", async () => {
      const result = await assessment.assess(farmer.id, { cropId: "rice" });
      expect(result.seasons.options.map((o) => o.season)).toContain("Kuruvai");
      expect(result.seasons.options.map((o) => o.season)).not.toContain("Navarai");
      expect(result.season).toBeNull();
      const cotton = await assessment.assess(otherFarmer.id, { cropId: "cotton" });
      expect(cotton.seasons.options.map((o) => o.season)).toEqual(["Summer irrigated", "Winter irrigated", "Winter rainfed"]);
    });

    it("flags an out-of-window date without changing it", async () => {
      const date = next("03-10");
      const result = await assessment.assess(farmer.id, { ...kuruvai(), sowingDate: date });
      expect(result.sowing?.status).toBe("early");
      expect(result.warnings.find((w) => w.code === "SOWING_OUTSIDE_WINDOW")?.requiresReason).toBe(true);
      expect(result.needsVerification).toBe(true);
    });

    it("rejects a season that does not apply to the farm", async () => {
      await expect(assessment.assess(farmer.id, { cropId: "rice", season: "Navarai" })).rejects.toThrow(/not a season/);
    });

    it("requires supervisor verification where no calendar exists", async () => {
      const result = await assessment.assess(farmer.id, { cropId: "turmeric", season: "Kharif", sowingDate: next("05-10") });
      expect(result.seasons.options).toHaveLength(0);
      expect(result.warnings.map((w) => w.code)).toEqual(expect.arrayContaining(["SEASON_UNVERIFIED", "CROP_LIMITED_DATA"]));
      expect(result.needsVerification).toBe(true);
    });

    it("uses the latest soil test and crop history", async () => {
      const [plot] = await plots.list(farmer.id);
      await plots.createTest(farmer.id, plot.id, { testedOn: "2025-01-01", nitrogen: 500 });
      await plots.createTest(farmer.id, plot.id, { testedOn: "2026-01-01", nitrogen: 200 });
      await ds.getRepository(CropHistory).save({
        farmerId: farmer.id, plotId: plot.id, cropName: "Brinjal", family: "Solanaceae", harvestDate: todayIst(), source: "legacy",
      } as any);
      const result = await assessment.assess(farmer.id, { cropId: "tomato", season: "Kharif", sowingDate: next("06-15") });
      expect(result.soil.ratings.find((r) => r.parameter === "nitrogen")?.rating).toBe("Low");
      expect(result.rotation.status).toBe("caution");
      expect(result.alternatives.map((a) => a.id)).toContain("rice");
    });

    it("compares the budget with sourced costs when they exist", async () => {
      await ds.getRepository(RefCultivationCost).save({
        cropId: "rice", state: "Tamil Nadu", costYear: "test", perHectare: 100000, components: { seed: 10000 },
        sourceTitle: "Spec source", sourceUrl: "https://example.test", datasetVersion: "spec",
      } as any);
      const result = await assessment.assess(farmer.id, { ...kuruvai(), budget: 1000 });
      expect(result.budget?.status).toBe("shortfall");
      const none = await assessment.assess(farmer.id, { ...kuruvai(), cropId: "cotton", season: undefined });
      expect(none.budget?.status).toBe("unavailable");
    });

    it("recommends only crops with a regional calendar, scored on checks with data", async () => {
      const result = await assessment.recommend(farmer.id, { sowingDate: next("06-15"), area: 2, budget: 50000 });
      const ids = result.recommendations.map((r) => r.crop.id);
      expect(ids).toContain("rice");
      expect(ids).not.toContain("tomato");
      const rice = result.recommendations.find((r) => r.crop.id === "rice")!;
      expect(rice.score).toMatch(/of \d checks passed/);
      expect(rice.expectedYield).toBeNull();
    });
  });

  describe("plan workflow", () => {
    it("saves a draft with a generated timeline and submits it to the supervisor", async () => {
      const draft = await plans.create(farmer.id, kuruvai());
      expect(draft).toMatchObject({ status: "draft", supervisorId: supervisor.id, season: "Kuruvai", seasonVerified: true });
      expect(draft.versions).toHaveLength(1);
      expect(draft.versions[0].kind).toBe("generated");
      expect(draft.assessment.datasetVersion).toBeTruthy();

      const sent = await plans.submit(farmer.id, draft.id);
      expect(sent.status).toBe("pending_supervisor");
      expect(await ds.getRepository(Notification).countBy({ userId: supervisor.id })).toBe(1);
      expect(await plans.list(supervisorCaller())).toHaveLength(1);
    });

    it("needs a reason for every warning that asks for one", async () => {
      const plan = await plans.create(farmer.id, { ...kuruvai(), sowingDate: next("03-10") });
      expect(plan.needsVerification).toBe(true);
      await expect(plans.submit(farmer.id, plan.id)).rejects.toThrow(/Give a reason/);
      const sent = await plans.submit(farmer.id, plan.id, { overrides: { SOWING_OUTSIDE_WINDOW: "Canal water arrives early this year" } });
      expect(sent.status).toBe("pending_supervisor");
      expect(sent.overrides.SOWING_OUTSIDE_WINDOW).toMatch(/Canal/);
    });

    it("needs a supervisor to submit", async () => {
      const plan = await plans.create(otherFarmer.id, { cropId: "ragi", area: 1, budget: 1000, sowingDate: next("06-15"), season: "Adipattam" });
      await expect(plans.submit(otherFarmer.id, plan.id)).rejects.toThrow(/no supervisor/);
    });

    it("keeps other people out", async () => {
      const plan = await plans.create(farmer.id, kuruvai());
      await plans.submit(farmer.id, plan.id);
      await expect(plans.detail({ id: otherFarmer.id, role: "Farmer" }, plan.id)).rejects.toThrow(/another farmer/);
      await expect(plans.detail({ id: stranger.id, role: "Supervisor" }, plan.id)).rejects.toThrow(/assigned supervisor/);
      await expect(plans.approve(stranger.id, plan.id, {})).rejects.toThrow(/assigned supervisor/);
      await expect(plans.accept(otherFarmer.id, plan.id)).rejects.toThrow(/another farmer/);
      expect(await plans.list({ id: stranger.id, role: "Supervisor" })).toEqual([]);
    });

    it("runs the full approval and revision loop and keeps every version", async () => {
      const plan = await plans.create(farmer.id, kuruvai(), );
      await plans.submit(farmer.id, plan.id);

      // Supervisor sends it back; farmer edits and resubmits.
      const back = await plans.requestChanges(supervisor.id, plan.id, { message: "Please reduce the area to 1.5 acres" });
      expect(back.status).toBe("changes_requested");
      await expect(plans.accept(farmer.id, plan.id)).rejects.toThrow(/cannot be done/);
      const edited = await plans.update(farmer.id, plan.id, { area: 1.5 });
      expect(edited.versions).toHaveLength(2);
      await plans.submit(farmer.id, plan.id);

      // Supervisor edits the timeline and sends it.
      const generated = edited.versions[1].activities;
      const revised = generated.map((a: any) => (a.id === "harvest" ? { ...a, estimatedCost: 5000 } : a));
      const sent = await plans.approve(supervisor.id, plan.id, { activities: revised, comment: "Added harvest labour cost" });
      expect(sent.status).toBe("pending_farmer");
      expect(sent.versions.map((v: any) => v.kind)).toEqual(["generated", "generated", "supervisor_edit"]);

      // Farmer asks for a change; supervisor resends; farmer accepts.
      const asked = await plans.requestRevision(farmer.id, plan.id, { message: "Move land preparation one week earlier", activityIds: ["land-prep", "nope"] });
      expect(asked.status).toBe("revision_requested");
      expect(asked.events.at(-1)).toMatchObject({ action: "revision_requested", activityIds: ["land-prep"] });
      const moved = revised.map((a: any) => (a.id === "land-prep" ? { ...a, start: addDays(a.start, -7), end: addDays(a.end, -7) } : a));
      await plans.approve(supervisor.id, plan.id, { activities: moved });
      const active = await plans.accept(farmer.id, plan.id);
      expect(active.status).toBe("active");
      expect(active.versions).toHaveLength(4);
      expect(active.acceptedVersionId).toBe(active.versions[3].id);
      // Earlier versions are untouched.
      expect(active.versions[2].activities.find((a: any) => a.id === "land-prep").start).toBe(
        generated.find((a: any) => a.id === "land-prep").start,
      );

      // The active plan becomes a crop on the existing pages.
      const crop = await ds.getRepository(Crop).findOneByOrFail({ id: active.cropId! });
      expect(crop).toMatchObject({ name: "Rice", planId: plan.id, createdBy: farmer.id, timelineStatus: "confirmed" });
      expect(active.events.map((e: any) => e.action)).toEqual([
        "created", "submitted", "changes_requested", "edited", "resubmitted", "edited_and_sent", "revision_requested", "edited_and_sent", "accepted",
      ]);
    });

    it("rejects a broken edited timeline", async () => {
      const plan = await plans.create(farmer.id, kuruvai());
      await plans.submit(farmer.id, plan.id);
      await expect(
        plans.approve(supervisor.id, plan.id, { activities: [{ id: "x", title: "X", start: "2027-02-02", end: "2027-01-01" }] }),
      ).rejects.toThrow(/ends before/);
      expect((await plans.detail(farmerCaller(), plan.id)).status).toBe("pending_supervisor");
    });

    it("tracks progress, completes the cycle and records history once", async () => {
      const plan = await plans.create(farmer.id, kuruvai());
      await plans.submit(farmer.id, plan.id);
      await plans.approve(supervisor.id, plan.id, {});
      await plans.accept(farmer.id, plan.id);

      const today = todayIst();
      await expect(plans.updateProgress(farmer.id, plan.id, "nope", { done: true })).rejects.toThrow(/not in the accepted/);
      await expect(plans.updateProgress(farmer.id, plan.id, "sowing", { actualStart: addDays(today, 3) })).rejects.toThrow(/future/);
      await plans.updateProgress(farmer.id, plan.id, "sowing", { done: true, actualCost: 1200 });
      await plans.updateProgress(farmer.id, plan.id, "land-prep", { actualStart: today, actualCost: 3000 });

      const done = await plans.complete(farmer.id, plan.id, { harvestDate: today, actualYield: 40, yieldUnit: "quintal" });
      expect(done.status).toBe("completed");
      await expect(plans.complete(farmer.id, plan.id, { harvestDate: today })).rejects.toThrow(/cannot be done/);
      const history = await plans.history(farmerCaller(), {});
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ cropName: "Rice", family: "Poaceae", actualCost: 4200, actualYield: 40, source: "plan", sowingDate: today });
      const crop = await ds.getRepository(Crop).findOneByOrFail({ id: done.cropId! });
      expect(crop.status).toBe("harvested");

      // The completed crop now drives the next rotation check.
      const nextRice = await assessment.assess(farmer.id, { cropId: "maize", season: "Kharif", sowingDate: next("06-15") });
      expect(nextRice.rotation.status).toBe("caution");
    });

    it("lets either side cancel with a reason, and only drafts can be deleted", async () => {
      const plan = await plans.create(farmer.id, kuruvai());
      await plans.submit(farmer.id, plan.id);
      await expect(plans.remove(farmer.id, plan.id)).rejects.toThrow(/Only a draft/);
      await expect(plans.cancel(supervisorCaller(), plan.id, {})).rejects.toThrow(/reason/);
      const cancelled = await plans.cancel(supervisorCaller(), plan.id, { reason: "Farmer changed crop" });
      expect(cancelled.status).toBe("cancelled");
      const draft = await plans.create(farmer.id, kuruvai());
      await plans.remove(farmer.id, draft.id);
      expect(await ds.getRepository(CropPlan).countBy({ id: draft.id })).toBe(0);
    });
  });

  describe("supervisor report", () => {
    it("returns the farmer's plans, versions, soil tests and history", async () => {
      const [plot] = await plots.list(farmer.id);
      await plots.createTest(farmer.id, plot.id, { testedOn: "2026-01-01", ph: 6.5 });
      const plan = await plans.create(farmer.id, kuruvai());
      await plans.submit(farmer.id, plan.id);
      const report = await plans.farmerReport(supervisor.id, farmer.id);
      expect(report.plans).toHaveLength(1);
      expect(report.plans[0].originalVersion?.kind).toBe("generated");
      expect(report.soilTests).toHaveLength(1);
      await expect(plans.farmerReport(stranger.id, farmer.id)).rejects.toThrow(/do not supervise/);
      await expect(plans.farmerReport(supervisor.id, otherFarmer.id)).rejects.toThrow(/do not supervise/);
    });
  });
});
