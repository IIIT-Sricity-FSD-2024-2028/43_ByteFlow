# Smart Crop Planning

The farmer picks a crop, area, budget and sowing date. The system finds the regional season and checks the sowing date, crop rotation, soil, water and budget. It then builds a timeline and sends the plan to the assigned supervisor. The plan goes back and forth between farmer and supervisor until the farmer accepts it. After acceptance it is tracked to harvest and saved in the crop history.

## Flow and statuses

```
Draft → Pending Supervisor Approval ⇄ Changes Requested from Farmer
      → Pending Farmer Acceptance ⇄ Revision Requested
      → Active → Completed            (Cancelled from any open status)
```

- The allowed moves are in `backend/src/crop-planning/logic/transitions.ts`. The backend refuses every other move.
- Only the owning farmer can submit, accept or request a revision. Only the assigned supervisor, who must still be supervising that farmer, can verify or edit.
- Like the crops API, a farmer is refused until onboarding (payment) is finished.

## Reference data: sources and gaps

The reference data lives in the `ref_*` tables and is seeded from `backend/src/crop-planning/reference/reference-data.ts`. Every row names its source. Nothing was estimated.

| Data | Source | Coverage |
|---|---|---|
| Growing period, water need, drought sensitivity, growth stages | FAO Irrigation Water Management manual 3, ch. 3, Tables 6, 7 and 14 | ~30 crops |
| Regional seasons and sowing windows | TNAU Agritech portal | **Tamil Nadu only**, at district level: rice, ragi, cotton, sugarcane |
| Soil rating limits (pH, OC, N, P, K) | TNAU soil rating chart | One chart |
| Crop-rotation rule (same family, 3-year gap) | Clemson HGIC crop rotation factsheet | General rule plus Solanaceae |
| Plant families | Clemson table / botanical classification | All crops |
| Cultivation costs | **None yet** (the CACP reports were too large to read) | The budget shows "Cost estimate unavailable" |
| Crop pH ranges, yield, profit | **None yet** | Shown as "no data" and never scored |

- **No calendar for the region** (any state other than Tamil Nadu for now): the app says so, lets the farmer choose a season, and flags the plan for supervisor verification.
- **No national dates are copied into states.**

### Adding data, such as your 50-crop CSV

```bash
cd backend
npm run crop-ref:import -- --type crops --file data/crops.csv --dry-run
npm run crop-ref:import -- --type crops --file data/crops.csv
npm run crop-ref:import -- --type calendars --file data/calendars.csv
npm run crop-ref:import -- --type costs --file data/costs.csv
```

- **Columns:** listed at the top of `backend/src/database/import-crop-reference.ts`.
- **Sources required:** rows without a `source_title` and `source_url` are rejected.
- **Where rows go:** `backend/data/crop-reference/imported.json`. The backend loads them on its next start as a new dataset version (`<version>+<hash>`).
- **Traceability:** every plan stores the dataset version it was checked against.

## Checks (all in `backend/src/crop-planning/logic/`)

- **`season.ts`**
  - Lookup order: district, then zone, then state, then national (provisional).
  - Matching ignores spelling differences ("Tiruchirappalli", "Trichy").
  - One season: chosen and read-only. Several: a dropdown.
- **`sowing.ts`**
  - Windows can cross the new year.
  - Dates in the past or more than a year ahead are rejected.
  - An out-of-window date is never changed. The farmer gets a warning, gives a reason, and the plan is flagged.
  - The same file is in `frontend/src/features/cropPlanning/logic/sowing.js`, so the check runs on both sides.
- **`checks.ts`**
  - **Rotation:** looks for the same family within the gap, using the plot's history. A warning never blocks the farmer.
  - **Soil:** uses the latest test. With no test it shows "Soil Nutrient Status Unknown". Values in another unit are not rated.
  - **Water:** a rainfed plot with a crop FAO rates as highly drought-sensitive, or with an irrigated season, gets a warning.
  - **Budget:** cost per hectare × area, shown as a breakdown, with the source year. Bigha is not converted because it varies by state.
- **`timeline.ts`**
  - Activities are laid over the FAO growth stages of the crop.
  - Crops without a stage split (rice, sugarcane, banana) get key dates only. Turmeric has no harvest date until the supervisor sets one.
  - Each row says what it is based on.
- **Recommendations:**
  - Only crops with a verified regional calendar are listed.
  - The score reads "N of M checks passed"; checks without data are listed but not counted.

## Database (migration `1792960000000-CreateCropPlanningTables`)

- **Reference tables:** `ref_dataset`, `ref_crops`, `ref_crop_calendars`, `ref_rotation_rules`, `ref_soil_ranges`, `ref_cultivation_costs`.
- **Farmer tables:**
  - `farm_plots`
  - `soil_tests` (history)
  - `crop_plans`
  - `crop_plan_versions` (rows are only inserted, never changed)
  - `crop_plan_events` (audit trail)
  - `crop_plan_progress` (actual values, kept apart from the plan)
  - `crop_history` (unique per plan)
- **Existing data:**
  - `crops` gets a `plan_id`, and `season` is widened to 60 characters.
  - Existing crops and timelines are not changed.
  - Backfill: one "Main farm" plot per farmer, from the profile, and harvested crops copied into `crop_history` as `legacy`.
  - When a plan is accepted, a `crops` row is created, so the existing pages, tasks and weather features see the crop.

## Redux (`frontend/src/features/cropPlanning/`)

- **State:** `state.cropPlanning` holds one repository slice per backend table, each with the four CRUD reducers: `refCrops`, `plots`, `soilTests`, `plans`, `versions`, `events`, `progress`, `history`.
- **Other slices:** `wizard` (Add Crop form and checks), `report`, `ui` and `planUi`.
- **Thunks:** every backend call is a thunk in `slices.js`.
- **Clearing:** state is cleared when a page closes (`useCropPlanningPage`). Nothing goes to localStorage.

## Pages

- **Farmer:**
  - `/farmer/crop-plans`: list and crop history.
  - `/farmer/crop-plans/new` and `/farmer/crop-plans/:id/edit`: the wizard.
  - `/farmer/crop-plans/:id`: accept or request changes, progress, complete.
  - "Add Crop" on the Crop Planning page and the dashboard card lead to these pages.
  - Profile → Farm plots & soil tests.
- **Supervisor:**
  - `/supervisor/crop-plans` and `/supervisor/crop-plans/:id`: Approve and send, Edit and send, or Request changes, with the version history and differences.
  - Reports & Analytics → Crop planning history.

## Tests

- **`logic/logic.spec.ts`:** season detection by district, sowing windows (including cross-year), rotation, soil, budget, timeline and status transitions.
- **`plans.service.spec.ts`:** the full loop on a database: submit with reasons, request changes, edit and send, request revision, accept, progress, complete, history and report, plus access checks.
- **`reference/csv-import.spec.ts`:** the CSV importer.
