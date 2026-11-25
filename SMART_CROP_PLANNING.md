# Smart Crop Planning

The farmer picks a crop, area, budget and sowing date. The system works out the season from the sowing date using the crop calendar, and checks crop rotation, soil, water and budget. It then builds a timeline and sends the plan to the assigned supervisor. The plan goes back and forth between farmer and supervisor until the farmer accepts it. After acceptance it is tracked to harvest and saved in the crop history.

## Flow and statuses

```
Draft → Pending Supervisor Approval ⇄ Changes Requested from Farmer
      → Pending Farmer Acceptance ⇄ Revision Requested
      → Active → Completed            (Cancelled from any open status)
```

- The allowed moves are in `backend/src/crop-planning/logic/transitions.ts`. The backend refuses every other move.
- Only the owning farmer can submit, accept or request a revision. Only the assigned supervisor, who must still be supervising that farmer, can verify or edit.
- Like the crops API, a farmer is refused until onboarding (payment) is finished.

## Crop calendar (the 50-crop CSV)

The crop list and the sowing calendar are the project's 50-crop India calendar. It's kept word for word as `CROP_CALENDAR_CSV` in `backend/src/crop-planning/reference/reference-data.ts`. It has 50 crops and 86 season rows (Kharif, Rabi, Zaid, plus Spring, Autumn, Adsali and Suru for sugarcane).

- **Months become whole-month windows.** "October – December" means 1 October to 31 December. February ends on the 29th in leap years and on the 28th otherwise.
- **The farmer enters only the sowing date.** The season is the one whose window contains the date. For example:
  - Wheat (Rabi, October – December) sown on 20 November is Rabi.
  - Rice sown in June is Kharif, in December Rabi, and in March Zaid.
- **A date outside every window is never changed.** The farmer sees "Wrong sowing date for Wheat: Wheat is sown only in Rabi (October – December). … your date is 46 days after it closes." They must give a reason, and the plan is flagged for the supervisor.
- **Overlapping windows.** Only where two seasons both contain the date (sugarcane Suru and Spring in February) can the farmer choose between them.
- **Same calendar everywhere.** It applies in every state. Imported regional rows (see below) take priority for their state.

## Add crop form

- **Order of the first step:** crop name (type to search), cultivation area, season, sowing date, then budget and variety.
- **Season:** detected from the crop calendar as the crop's season whose window is open now or opens next. Crops with several seasons get a dropdown.
- **Sowing date:** the picker allows only that season's next window. For example, Rabi wheat opened on 23 Nov allows 23 Nov – 31 Dec, and the date starts on the first allowed day.

## Soil at the farm's location and crops that use up nutrients

- **Soil source:** the plot's latest soil test. Without one, an estimate for the farm's position from ISRIC SoilGrids 2.0 (250 m global map, topsoil 0–15 cm):
  - **Position:** the farm-weather location, which is the farmer's GPS, else the geocoded address.
  - **Values:** pH and organic carbon are rated with the TNAU limits. SoilGrids gives total nitrogen, which is shown but not rated, because soil tests report available nitrogen.
  - **Caching:** one lookup per farm, cached in `farm_soil_estimates` (migration `1792970000000`), with calls spaced 12 s apart for ISRIC's fair-use limit.
  - **When there's no value:** SoilGrids has none for towns and water, and the soil shows as unknown with the reason.
- **Rule** (TNAU "Criteria to select crops in sequence for rotational cropping": "Non-leguminous crops should be followed by leguminous crops and vice-versa"):
  - **Trigger:** the soil is rated Low in nitrogen or organic carbon, and the crop isn't a legume.
  - **Warning:** `SOIL_NUTRIENT_DRAIN`. The farmer must give a reason, and the supervisor sees it.
- **Suggestions:**
  - **Instead:** legumes whose calendar window contains the same sowing date.
  - **If the farmer continues:** legumes whose next window starts after the expected harvest. That's the sowing date plus the FAO growing period, or the end of the sowing window when the duration isn't known.
  - **Where they show:** the advice is stored with the plan, so the farmer's and the supervisor's plan pages show it too.
- **Legumes:** the 12 legumes of the crop list (marked nitrogen-fixing). No crop-specific nutrient uptake figures are used, because no source gave them.
- **Suggest crops:** a "Soil nutrients" check is added, so on low soil, legumes pass and other crops fail.

## Other reference data

| Data | Source | Coverage |
|---|---|---|
| Growing period, water need, drought sensitivity, growth stages | FAO Irrigation Water Management manual 3, ch. 3, Tables 6, 7 and 14 | 31 of the 50 crops |
| Soil rating limits (pH, OC, N, P, K) | TNAU soil rating chart | One chart |
| Crop-rotation rule (same family, 3-year gap) | Clemson HGIC crop rotation factsheet | General rule plus Solanaceae |
| Plant families | Clemson table / botanical classification | All crops |
| Cultivation costs | **None yet** | The budget shows "Cost estimate unavailable" |
| Crop pH ranges, yield, profit | **None yet** | Shown as "no data" and never scored |

FAO lists no duration for 19 crops: chickpea, pigeon pea, green gram, black gram, cowpea, horse gram, moth bean, mustard, sesame, safflower, castor, niger, jute, okra, cauliflower, watermelon, bitter gourd, bottle gourd and turmeric. Their timeline shows the dates up to sowing, and the supervisor sets the harvest date.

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
  - Lookup order: district, then zone, then state, then the national crop calendar.
  - Matching ignores spelling differences ("Tiruchirappalli", "Trichy").
- **`sowing.ts`**
  - `seasonForDate` picks the season from the sowing date, or the nearest season when the date fits none.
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
  - Activities are laid over the FAO growth stages of the crop, then put in one chain: every task starts after the day the previous task ends (`sequenceActivities`). Sowing keeps the planned date; the tasks before it are chained backwards from it and the tasks after it forwards.
  - Crops without a stage split (rice, sugarcane, banana) get key dates only. Turmeric has no harvest date until the supervisor sets one.
  - Each row says what it is based on.
  - A supervisor's edited timeline is checked again: no task may start on or before the previous task's end (or start, when it has no end). The edit form's date pickers refuse such dates.
  - Progress follows the allotted dates: the farmer can mark a task done only from its allotted start date, actual dates cannot be before it, and ticking Done records the planned dates (a window still running ends today).
- **Recommendations:**
  - Only crops whose crop-calendar window holds the sowing date (or opens in the next 60 days) are listed.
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

- **`logic/logic.spec.ts`:** the CSV calendar (50 crops, every row), season from the sowing date (wheat in January and February is wrong, rice changes season by month, overlapping sugarcane windows, end of February), rotation, soil, budget, timeline and status transitions.
- **`plans.service.spec.ts`:** the full loop on a database: submit with reasons, request changes, edit and send, request revision, accept, progress, complete, history and report, plus access checks.
- **`reference/csv-import.spec.ts`:** the CSV importer.
