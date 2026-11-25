import { DataSource } from "typeorm";
import { LandService } from "../common/land/land.service";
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
import { RefCrop, RefCultivationCost } from "./entities/reference.entities";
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
  let landService: LandService;
  let farmer: User;
  let otherFarmer: User;
  let supervisor: User;
  let stranger: User;
  const gateway = { notifyUser: jest.fn() };

  const farmerCaller = () => ({ id: farmer.id, role: "Farmer" });
  const supervisorCaller = () => ({ id: supervisor.id, role: "Supervisor" });
  // The farmer gives only the sowing date; 15 June is in rice's Kharif window.
  const kharifRice = () => ({ cropId: "rice", area: 2, budget: 40000, sowingDate: next("06-15") });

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
    landService = new LandService(users, ds.getRepository(CropPlan), ds.getRepository(Crop));
    assessment = new AssessmentService(reference, plots, users, ds.getRepository(CropHistory), landService);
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

    it("works out the season from the sowing date", async () => {
      const noDate = await assessment.assess(farmer.id, { cropId: "rice" });
      expect(noDate.seasons.options.map((o) => o.season)).toEqual(["Zaid", "Kharif", "Rabi"]);
      expect(noDate.season).toBeNull();
      const kharif = await assessment.assess(farmer.id, kharifRice());
      expect(kharif).toMatchObject({ season: "Kharif", seasonVerified: true, sowing: { status: "within" } });
      expect(kharif.seasons.matching).toEqual(["Kharif"]);
      const zaid = await assessment.assess(farmer.id, { ...kharifRice(), sowingDate: next("03-10") });
      expect(zaid.season).toBe("Zaid");
      const cotton = await assessment.assess(otherFarmer.id, { cropId: "cotton" });
      expect(cotton.seasons.options.map((o) => o.season)).toEqual(["Kharif"]);
      expect(cotton.seasons.locked).toBe(true);
    });

    it("warns when wheat is sown in February", async () => {
      const result = await assessment.assess(farmer.id, { cropId: "wheat", area: 2, budget: 40000, sowingDate: next("02-15") });
      expect(result.season).toBe("Rabi");
      expect(result.sowing?.status).toBe("late");
      const warning = result.warnings.find((w) => w.code === "SOWING_OUTSIDE_WINDOW")!;
      expect(warning.title).toBe("Wrong sowing date for Wheat");
      expect(warning.message).toMatch(/^Wheat is sown only in Rabi \(October – December\)\./);
      expect(warning.requiresReason).toBe(true);
    });

    it("flags an out-of-window date without changing it", async () => {
      const date = next("09-10");
      const result = await assessment.assess(farmer.id, { ...kharifRice(), sowingDate: date });
      expect(result.sowing?.status).toBe("late");
      expect(result.warnings.find((w) => w.code === "SOWING_OUTSIDE_WINDOW")?.requiresReason).toBe(true);
      expect(result.needsVerification).toBe(true);
    });

    it("ignores a season the sowing date is not in", async () => {
      const result = await assessment.assess(farmer.id, { ...kharifRice(), season: "Rabi" });
      expect(result.season).toBe("Kharif");
    });

    it("requires supervisor verification where no calendar exists", async () => {
      // An imported crop without calendar rows (every crop of the 50-crop calendar has some).
      await ds.getRepository(RefCrop).save({
        id: "spec-crop", name: "Spec crop", aliases: [], family: null, nitrogenFixing: null, durationMin: null, durationMax: null,
        waterNeedMin: null, waterNeedMax: null, droughtSensitivity: null, stages: [], faoName: null,
        notes: "No reference data.", sources: [], datasetVersion: "spec",
      } as any);
      const result = await assessment.assess(farmer.id, { cropId: "spec-crop", season: "Kharif", sowingDate: next("05-10") });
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
      const result = await assessment.assess(farmer.id, { ...kharifRice(), budget: 1000 });
      expect(result.budget?.status).toBe("shortfall");
      const none = await assessment.assess(farmer.id, { ...kharifRice(), cropId: "cotton", season: undefined });
      expect(none.budget?.status).toBe("unavailable");
    });

    it("recommends only crops whose calendar window holds the date, scored on checks with data", async () => {
      const result = await assessment.recommend(farmer.id, { sowingDate: next("06-15"), area: 2, budget: 50000 });
      expect(result.recommendations.length).toBeGreaterThanOrEqual(3);
      expect(result.recommendations.length).toBeLessThanOrEqual(5);
      const ids = result.recommendations.map((r) => r.crop.id);
      expect(ids).not.toContain("wheat"); // Rabi only
      for (const r of result.recommendations) {
        expect(r.checks.find((c) => c.key === "season")?.result).toBe("pass");
        expect(r.score).toMatch(/of \d checks passed/);
        expect(r.expectedYield).toBeNull();
      }
      const winter = await assessment.recommend(farmer.id, { sowingDate: next("11-01") });
      expect(winter.recommendations.map((r) => r.season)).not.toContain("Kharif");
    });
  });

  describe("soil at the farm's location", () => {
    // A stand-in for the SoilGrids lookup: no network in tests.
    const withSoil = (organicCarbon: number | null) =>
      new AssessmentService(reference, plots, ds.getRepository(User), ds.getRepository(CropHistory), landService, {
        forFarmer: async () =>
          organicCarbon === null
            ? { status: "no_data", values: null, message: "The global soil map has no value at your farm's position." }
            : {
                status: "ok",
                values: { ph: 7.6, organicCarbon, totalNitrogen: 0.6, latitude: 10.8, longitude: 79.1, precision: "village", fetchedAt: "2026-11-23" },
              },
      } as any);

    it("warns about a non-legume on low soil and suggests legumes now and after the harvest", async () => {
      const result = await withSoil(0.35).assess(farmer.id, { cropId: "maize", area: 2, budget: 40000, sowingDate: next("06-15") });
      expect(result.soil).toMatchObject({ source: "location", status: "rated" });
      expect(result.nutrients.status).toBe("drain");
      const warning = result.warnings.find((w) => w.code === "SOIL_NUTRIENT_DRAIN")!;
      expect(warning.requiresReason).toBe(true);
      expect(result.needsVerification).toBe(true);

      const instead = result.soilAlternatives!.instead.map((c) => c.id);
      expect(instead).toEqual(expect.arrayContaining(["green-gram", "black-gram", "pigeon-pea"]));
      expect(instead).not.toContain("chickpea"); // Rabi only: not sown in June
      // Maize: FAO 125–180 days, so the next crops start after sowing + 180 days.
      const after = result.soilAlternatives!.next;
      expect(after.after).toBe(addDays(next("06-15"), 180));
      expect(after.crops.length).toBeGreaterThan(0);
      for (const c of after.crops) expect(c.start >= after.after!).toBe(true);
    });

    it("does not warn for a legume, or when the soil is not low", async () => {
      const legume = await withSoil(0.35).assess(farmer.id, { cropId: "green-gram", area: 2, budget: 40000, sowingDate: next("06-15") });
      expect(legume.nutrients.status).toBe("ok");
      expect(legume.soilAlternatives).toBeNull();
      const good = await withSoil(0.9).assess(farmer.id, { cropId: "maize", area: 2, budget: 40000, sowingDate: next("06-15") });
      expect(good.nutrients.status).toBe("ok");
    });

    it("prefers the plot's soil test over the location estimate", async () => {
      const [plot] = await plots.list(farmer.id);
      await plots.createTest(farmer.id, plot.id, { testedOn: "2026-01-01", organicCarbon: 0.9, nitrogen: 300 });
      const result = await withSoil(0.35).assess(farmer.id, { cropId: "maize", area: 2, budget: 40000, sowingDate: next("06-15") });
      expect(result.soil.source).toBe("test");
      expect(result.nutrients.status).toBe("ok");
    });

    it("says why soil is unknown when the map has no value", async () => {
      const result = await withSoil(null).assess(farmer.id, { cropId: "maize", area: 2, budget: 40000, sowingDate: next("06-15") });
      expect(result.nutrients.status).toBe("unknown");
      expect(result.warnings.find((w) => w.code === "SOIL_UNKNOWN")!.message).toMatch(/global soil map has no value/);
    });

    it("scores soil nutrients in the crop suggestions", async () => {
      const result = await withSoil(0.35).recommend(farmer.id, { sowingDate: next("06-15") });
      for (const r of result.recommendations) {
        const check = r.checks.find((c) => c.key === "nutrients")!;
        expect(check.result).toBe(r.crop.nitrogenFixing ? "pass" : "fail");
      }
      expect(result.recommendations[0].crop.nitrogenFixing).toBe(true);
    });

    it("gives each season the next open sowing window for the date picker", async () => {
      const result = await assessment.assess(farmer.id, { cropId: "wheat" });
      const rabi = result.seasons.options[0];
      expect(rabi.next!.start >= todayIst()).toBe(true);
      expect(rabi.next!.end.slice(5)).toBe("12-31");
    });
  });

  describe("plan workflow", () => {
    it("saves a draft with a generated timeline and submits it to the supervisor", async () => {
      const draft = await plans.create(farmer.id, kharifRice());
      expect(draft).toMatchObject({ status: "draft", supervisorId: supervisor.id, season: "Kharif", seasonVerified: true });
      expect(draft.versions).toHaveLength(1);
      expect(draft.versions[0].kind).toBe("generated");
      expect(draft.assessment.datasetVersion).toBeTruthy();

      const sent = await plans.submit(farmer.id, draft.id);
      expect(sent.status).toBe("pending_supervisor");
      expect(await ds.getRepository(Notification).countBy({ userId: supervisor.id })).toBe(1);
      expect(await plans.list(supervisorCaller())).toHaveLength(1);
    });

    it("needs a reason for every warning that asks for one", async () => {
      const plan = await plans.create(farmer.id, { ...kharifRice(), sowingDate: next("09-10") });
      expect(plan.needsVerification).toBe(true);
      await expect(plans.submit(farmer.id, plan.id)).rejects.toThrow(/Give a reason/);
      const sent = await plans.submit(farmer.id, plan.id, { overrides: { SOWING_OUTSIDE_WINDOW: "Canal water arrives early this year" } });
      expect(sent.status).toBe("pending_supervisor");
      expect(sent.overrides.SOWING_OUTSIDE_WINDOW).toMatch(/Canal/);
    });

    it("needs a supervisor to submit", async () => {
      const plan = await plans.create(otherFarmer.id, { cropId: "ragi", area: 1, budget: 1000, sowingDate: next("06-15") });
      await expect(plans.submit(otherFarmer.id, plan.id)).rejects.toThrow(/no supervisor/);
    });

    it("keeps other people out", async () => {
      const plan = await plans.create(farmer.id, kharifRice());
      await plans.submit(farmer.id, plan.id);
      await expect(plans.detail({ id: otherFarmer.id, role: "Farmer" }, plan.id)).rejects.toThrow(/another farmer/);
      await expect(plans.detail({ id: stranger.id, role: "Supervisor" }, plan.id)).rejects.toThrow(/assigned supervisor/);
      await expect(plans.approve(stranger.id, plan.id, {})).rejects.toThrow(/assigned supervisor/);
      await expect(plans.accept(otherFarmer.id, plan.id)).rejects.toThrow(/another farmer/);
      expect(await plans.list({ id: stranger.id, role: "Supervisor" })).toEqual([]);
    });

    it("runs the full approval and revision loop and keeps every version", async () => {
      const plan = await plans.create(farmer.id, kharifRice(), );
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
      const asked = await plans.requestRevision(farmer.id, plan.id, { message: "Move harvesting one week later", activityIds: ["harvest", "nope"] });
      expect(asked.status).toBe("revision_requested");
      expect(asked.events.at(-1)).toMatchObject({ action: "revision_requested", activityIds: ["harvest"] });
      const moved = revised.map((a: any) =>
        a.id === "harvest" || a.id === "post-harvest" ? { ...a, start: addDays(a.start, 7), end: addDays(a.end, 7) } : a,
      );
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
      expect(crop).toMatchObject({ name: "Rice (Paddy)", planId: plan.id, createdBy: farmer.id, timelineStatus: "confirmed" });
      expect(active.events.map((e: any) => e.action)).toEqual([
        "created", "submitted", "changes_requested", "edited", "resubmitted", "edited_and_sent", "revision_requested", "edited_and_sent", "accepted",
      ]);
    });

    it("rejects a broken edited timeline", async () => {
      const plan = await plans.create(farmer.id, kharifRice());
      await plans.submit(farmer.id, plan.id);
      await expect(
        plans.approve(supervisor.id, plan.id, { activities: [{ id: "x", title: "X", start: "2027-02-02", end: "2027-01-01" }] }),
      ).rejects.toThrow(/ends before/);
      await expect(
        plans.approve(supervisor.id, plan.id, {
          activities: [
            { id: "a", title: "First task", start: "2027-01-01", end: "2027-01-10" },
            { id: "b", title: "Second task", start: "2027-01-05", end: "2027-01-06" },
          ],
        }),
      ).rejects.toThrow(/starts on 2027-01-05, before Activity 1/);
      expect((await plans.detail(farmerCaller(), plan.id)).status).toBe("pending_supervisor");
    });

    it("marks tasks only from their allotted date, completes the cycle and records history once", async () => {
      const today = todayIst();
      // Wheat is in its Rabi window today, so its timeline already has tasks due.
      const plan = await plans.create(farmer.id, { cropId: "wheat", area: 2, budget: 40000, sowingDate: today });
      await plans.submit(farmer.id, plan.id);
      await plans.approve(supervisor.id, plan.id, {});
      const active = await plans.accept(farmer.id, plan.id);
      const accepted = active.versions.find((v: any) => v.id === active.acceptedVersionId)!;
      const allotted = (id: string) => accepted.activities.find((a: any) => a.id === id)!;

      await expect(plans.updateProgress(farmer.id, plan.id, "nope", { done: true })).rejects.toThrow(/not in the accepted/);
      await expect(plans.updateProgress(farmer.id, plan.id, "sowing", { actualStart: addDays(today, 3) })).rejects.toThrow(/future/);
      await expect(plans.updateProgress(farmer.id, plan.id, "harvest", { done: true })).rejects.toThrow(/allotted .*only from that date/);
      await expect(plans.updateProgress(farmer.id, plan.id, "harvest", { actualStart: today })).rejects.toThrow(/before that date/);

      const sowing = await plans.updateProgress(farmer.id, plan.id, "sowing", { done: true, actualCost: 1200 });
      expect(sowing).toMatchObject({ actualStart: today, actualEnd: today });
      const landPrep = await plans.updateProgress(farmer.id, plan.id, "land-prep", { done: true, actualCost: 3000 });
      expect(landPrep).toMatchObject({ actualStart: allotted("land-prep").start, actualEnd: today });

      const done = await plans.complete(farmer.id, plan.id, { harvestDate: today, actualYield: 40, yieldUnit: "quintal" });
      expect(done.status).toBe("completed");
      await expect(plans.complete(farmer.id, plan.id, { harvestDate: today })).rejects.toThrow(/cannot be done/);
      const history = await plans.history(farmerCaller(), {});
      expect(history).toHaveLength(1);
      expect(history[0]).toMatchObject({ cropName: "Wheat", family: "Poaceae", actualCost: 4200, actualYield: 40, source: "plan", sowingDate: today });
      const crop = await ds.getRepository(Crop).findOneByOrFail({ id: done.cropId! });
      expect(crop.status).toBe("harvested");

      // The completed crop now drives the next rotation check.
      const nextRice = await assessment.assess(farmer.id, { cropId: "maize", season: "Kharif", sowingDate: next("06-15") });
      expect(nextRice.rotation.status).toBe("caution");
    });

    it("blocks completion before activity start and permits it on time or overdue", async () => {
      const plan = await plans.create(farmer.id, kharifRice());
      await plans.submit(farmer.id, plan.id);
      await plans.approve(supervisor.id, plan.id, {});
      const active = await plans.accept(farmer.id, plan.id);

      const today = todayIst();
      const version = await ds.getRepository(CropPlanVersion).findOneByOrFail({ id: active.acceptedVersionId! });
      const setWindow = async (activityId: string, start: string, end: string) => {
        version.activities = version.activities.map((activity) =>
          activity.id === activityId ? { ...activity, start, end } : activity,
        );
        await ds.getRepository(CropPlanVersion).save(version);
      };

      await setWindow("sowing", addDays(today, 1), addDays(today, 2));
      await expect(plans.updateProgress(farmer.id, plan.id, "sowing", { done: true })).rejects.toThrow(/only from that date/);

      await setWindow("sowing", today, today);
      const onTime = await plans.updateProgress(farmer.id, plan.id, "sowing", { done: true });
      expect(onTime).toMatchObject({ actualEnd: today });

      await setWindow("land-prep", addDays(today, -2), addDays(today, -1));
      const overdue = await plans.updateProgress(farmer.id, plan.id, "land-prep", { done: true });
      expect(overdue).toMatchObject({ actualEnd: today });
    });

    it("routes active modifications through supervisor review and farmer acceptance without losing progress", async () => {
      const today = todayIst();
      const plan = await plans.create(farmer.id, { cropId: "wheat", area: 2, budget: 40000, sowingDate: today });
      await plans.submit(farmer.id, plan.id);
      await plans.approve(supervisor.id, plan.id, {});
      const active = await plans.accept(farmer.id, plan.id);
      const cropId = active.cropId!;
      const accepted = await ds.getRepository(CropPlanVersion).findOneByOrFail({ id: active.acceptedVersionId! });
      await plans.updateProgress(farmer.id, plan.id, "sowing", { done: true, actualCost: 1200 });
      await plans.updateProgress(farmer.id, plan.id, "land-prep", { actualCost: 800, note: "Labour booked" });

      const requested = await plans.requestRevision(farmer.id, plan.id, { message: "Move land preparation earlier" });
      expect(requested.status).toBe("revision_requested");
      await expect(plans.cancel(farmerCaller(), plan.id, { reason: "Skip this crop cycle" })).rejects.toThrow(/cancellation request/);
      const declined = await plans.declineModification(supervisor.id, plan.id, { reason: "The current schedule is necessary" });
      expect(declined.status).toBe("active");
      await plans.requestRevision(farmer.id, plan.id, { message: "Please reconsider the land preparation date" });

      const revised = accepted.activities.map((activity) =>
        activity.id === "land-prep" ? { ...activity, estimatedCost: Number(activity.estimatedCost || 0) + 100 } : activity,
      );
      const sent = await plans.approve(supervisor.id, plan.id, { activities: revised, comment: "Adjusted labour estimate" });
      expect(sent.status).toBe("pending_farmer");
      expect(sent.versions).toHaveLength(2);
      const reaccepted = await plans.accept(farmer.id, plan.id);
      expect(reaccepted).toMatchObject({ status: "active", cropId });
      expect(reaccepted.versions).toHaveLength(2);

      const preservedProgress = await ds.getRepository(CropPlanProgress).find({ where: { planId: plan.id } });
      expect(preservedProgress).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ activityId: "sowing", actualCost: 1200, completedAt: expect.any(Date) }),
          expect.objectContaining({ activityId: "land-prep", actualCost: 800, note: "Labour booked" }),
        ]),
      );
      const crop = await ds.getRepository(Crop).findOneByOrFail({ id: cropId });
      expect(crop.timeline.find((activity: any) => activity.id === "sowing").status).toBe("completed");
      expect(crop.timeline.find((activity: any) => activity.id === "land-prep").status).toBe("pending");
      expect(reaccepted.events.at(-1).action).toBe("accepted");
    });

    it("requires supervisor approval to cancel an active crop and preserves completed records", async () => {
      const plan = await plans.create(farmer.id, kharifRice());
      await plans.submit(farmer.id, plan.id);
      await plans.approve(supervisor.id, plan.id, {});
      const active = await plans.accept(farmer.id, plan.id);
      const today = todayIst();
      const accepted = await ds.getRepository(CropPlanVersion).findOneByOrFail({ id: active.acceptedVersionId! });
      accepted.activities = accepted.activities.map((activity) =>
        activity.id === "sowing" ? { ...activity, start: today, end: today } : activity,
      );
      await ds.getRepository(CropPlanVersion).save(accepted);
      await plans.updateProgress(farmer.id, plan.id, "sowing", { done: true, actualCost: 1200 });

      const request = await plans.requestCancellation(farmer.id, plan.id, { reason: "Severe water shortage" });
      expect(request.status).toBe("cancellation_requested");
      await expect(plans.updateProgress(farmer.id, plan.id, "land-prep", { done: true })).rejects.toThrow(/active plan/);
      await expect(plans.cancel(farmerCaller(), plan.id, { reason: "Cancel immediately" })).rejects.toThrow(/cannot be done/);
      const declined = await plans.declineCancellation(supervisor.id, plan.id, { reason: "Water access is expected to return" });
      expect(declined.status).toBe("active");
      await plans.requestCancellation(farmer.id, plan.id, { reason: "Severe water shortage continues" });

      const cancelled = await plans.approveCancellation(supervisor.id, plan.id);
      expect(cancelled.status).toBe("cancelled");
      expect(cancelled.versions).toHaveLength(1);
      expect(cancelled.progress).toEqual(
        expect.arrayContaining([expect.objectContaining({ activityId: "sowing", actualCost: 1200 })]),
      );
      const crop = await ds.getRepository(Crop).findOneByOrFail({ id: active.cropId! });
      expect(crop.timeline.find((activity: any) => activity.id === "sowing").status).toBe("completed");
      expect(crop.timeline.filter((activity: any) => activity.status === "cancelled").length).toBeGreaterThan(0);
      expect(await ds.getRepository(CropHistory).countBy({ planId: plan.id })).toBe(0);
      expect(cancelled.events.at(-1).action).toBe("cancellation_approved");
    });

    it("requires withdrawal during supervisor approval and only permits cancellation after farmer review", async () => {
      const plan = await plans.create(farmer.id, kharifRice());
      await plans.submit(farmer.id, plan.id);
      await expect(plans.remove(farmer.id, plan.id)).rejects.toThrow(/Only a draft/);
      await expect(plans.cancel(supervisorCaller(), plan.id, {})).rejects.toThrow(/reason/);
      await expect(plans.cancel(supervisorCaller(), plan.id, { reason: "Farmer changed crop" })).rejects.toThrow(/cannot be done/);
      await plans.approve(supervisor.id, plan.id, {});
      const cancelled = await plans.cancel(farmerCaller(), plan.id, { reason: "Farmer changed crop" });
      expect(cancelled.status).toBe("cancelled");
      const draft = await plans.create(farmer.id, kharifRice());
      await plans.remove(farmer.id, draft.id);
      expect(await ds.getRepository(CropPlan).countBy({ id: draft.id })).toBe(0);
    });
  });

  describe("land: the crops share one registered landholding", () => {
    it("refuses a crop that does not fit in what the other crops left free", async () => {
      // The farmer registered 10 acres. Two live crops take 7 of them.
      await plans.create(farmer.id, { ...kharifRice(), area: 4 });
      await plans.create(farmer.id, { ...kharifRice(), area: 3, sowingDate: next("03-10") });

      const land = await landService.allocation(farmer.id);
      expect(land).toMatchObject({ registered: { area: 10, unit: "Acres" }, allocated: 7, remaining: 3 });
      await expect(plans.create(farmer.id, { ...kharifRice(), area: 3.5 })).rejects.toThrow(/only 3 Acres is still free/);
      await expect(plans.create(farmer.id, { ...kharifRice(), area: 3 })).resolves.toMatchObject({ area: 3 });
    });

    it("shows the remaining land in the assessment", async () => {
      await plans.create(farmer.id, { ...kharifRice(), area: 4 });
      const result = await assessment.assess(farmer.id, { ...kharifRice(), area: 2 });
      expect(result.land).toMatchObject({ total: 10, allocated: 4, remaining: 6, unit: "Acres" });
    });

    it("leaves the plan being edited out of its own check", async () => {
      const plan = await plans.create(farmer.id, { ...kharifRice(), area: 4 });
      await plans.create(farmer.id, { ...kharifRice(), area: 3, sowingDate: next("03-10") });
      // Growing the draft from 4 to 6 still fits: 6 + 3 = 9 of 10.
      const grown = await plans.update(farmer.id, plan.id, { area: 6 });
      expect(Number(grown.area)).toBe(6);
      // 8 + 3 = 11 would not.
      await expect(plans.update(farmer.id, plan.id, { area: 8 })).rejects.toThrow(/only 7 Acres/);
    });

    it("frees the land of a cancelled crop", async () => {
      await plans.create(farmer.id, { ...kharifRice(), area: 9 });
      const drop = await plans.create(farmer.id, { ...kharifRice(), area: 1, sowingDate: next("03-10") });
      await expect(plans.create(farmer.id, { ...kharifRice(), area: 1 })).rejects.toThrow(/only 0 Acres/);
      await plans.cancel(farmerCaller(), drop.id, { reason: "Changed my mind" });
      await expect(plans.create(farmer.id, { ...kharifRice(), area: 1 })).resolves.toBeTruthy();
    });

    it("needs the land area on the profile before a plan can be made", async () => {
      const blank = await ds.getRepository(User).save({
        name: "blank",
        role: "Farmer",
        email: "blank@spec.local",
        status: "active",
        farmerProfile: { location: { district: "Thanjavur", state: "Tamil Nadu" } },
      } as any);
      await expect(plans.create(blank.id, kharifRice())).rejects.toThrow(/Add your total land area/);
    });
  });

  describe("supervisor report", () => {
    it("returns the farmer's plans, versions, soil tests and history", async () => {
      const [plot] = await plots.list(farmer.id);
      await plots.createTest(farmer.id, plot.id, { testedOn: "2026-01-01", ph: 6.5 });
      const plan = await plans.create(farmer.id, kharifRice());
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
