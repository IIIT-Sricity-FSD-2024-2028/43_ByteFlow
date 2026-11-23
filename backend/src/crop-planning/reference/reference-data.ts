/**
 * Agricultural reference dataset (seed source for the ref_* tables).
 *
 * Every value here comes from a cited page that was read on VERIFIED_ON.
 * Nothing is estimated. Where no source was found the field is null and the
 * app shows "no data" instead of guessing. Add rows with the CSV importer
 * (scripts/import-crop-reference.ts) or by editing this file and bumping
 * DATASET_VERSION; the loader replaces the reference tables on the next start.
 */

export const DATASET_VERSION = "2026.11-1";
const VERIFIED_ON = "2026-11-23";

export interface Source {
  title: string;
  url: string;
}

export const SOURCES = {
  fao: {
    title: "FAO Irrigation Water Management Training Manual No. 3, Ch. 3 'Crop water needs' (Tables 6, 7, 14)",
    url: "https://www.fao.org/4/s2022e/s2022e07.htm",
  },
  clemson: {
    title: "Clemson Cooperative Extension HGIC, 'Crop Rotation' factsheet (2021)",
    url: "https://hgic.clemson.edu/factsheet/crop-rotation/",
  },
  botany: { title: "Standard botanical classification (plant family)", url: "" },
  tnauSoil: {
    title: "TNAU Agritech Portal, 'Rating Chart for Soil Test Data'",
    url: "https://agritech.tnau.ac.in/agriculture/agri_soil_rating.html",
  },
  tnauRice: {
    title: "TNAU Agritech Portal, Rice: season and varieties",
    url: "https://agritech.tnau.ac.in/agriculture/agri_seasonandvarieties_rice.html",
  },
  tnauRagi: {
    title: "TNAU Agritech Portal, Ragi: season and varieties",
    url: "https://agritech.tnau.ac.in/agriculture/agri_seasonandvarieties_ragi.html",
  },
  tnauCotton: {
    title: "TNAU Agritech Portal, Cotton: season and varieties",
    url: "https://agritech.tnau.ac.in/agriculture/agri_seasonandvarieties_cotton.html",
  },
  tnauSugarcane: {
    title: "TNAU Agritech Portal, Sugarcane: season and varieties",
    url: "https://agritech.tnau.ac.in/agriculture/agri_seasonandvarieties_sugarcane.html",
  },
} satisfies Record<string, Source>;

/** FAO Table 7 row: days in each growth stage (the four stages add up to total). */
export interface StageRow {
  total: number;
  initial: number;
  development: number;
  mid: number;
  late: number;
}

export interface RefCropSeed {
  id: string;
  name: string;
  aliases: string[];
  family: string | null;
  familySource: keyof typeof SOURCES | null;
  nitrogenFixing: boolean | null;
  durationMin: number | null;
  durationMax: number | null;
  waterNeedMin: number | null; // mm per growing period (FAO Table 14)
  waterNeedMax: number | null;
  droughtSensitivity: string | null; // FAO Table 14 wording
  stages: StageRow[]; // FAO Table 7 (min and max rows); empty when not listed
  faoName: string | null; // the FAO table row this crop was matched to
  notes: string | null;
}

const s = (total: number, initial: number, development: number, mid: number, late: number): StageRow => ({
  total,
  initial,
  development,
  mid,
  late,
});

type Fao = Pick<RefCropSeed, "durationMin" | "durationMax" | "waterNeedMin" | "waterNeedMax" | "droughtSensitivity" | "stages" | "faoName">;
const fao = (
  faoName: string,
  duration: [number, number] | null,
  water: [number, number, string] | null,
  stages: StageRow[] = [],
): Fao => ({
  faoName,
  durationMin: duration?.[0] ?? null,
  durationMax: duration?.[1] ?? null,
  waterNeedMin: water?.[0] ?? null,
  waterNeedMax: water?.[1] ?? null,
  droughtSensitivity: water?.[2] ?? null,
  stages,
});
const none: Fao = fao("", null, null);
none.faoName = null;

const crop = (
  id: string,
  name: string,
  aliases: string[],
  family: string | null,
  familySource: RefCropSeed["familySource"],
  data: Fao,
  notes: string | null = null,
): RefCropSeed => ({
  id,
  name,
  aliases,
  family,
  familySource,
  nitrogenFixing: family === "Leguminosae" ? true : null,
  ...data,
  notes,
});

const CEREAL_STAGES = [s(120, 15, 25, 50, 30), s(150, 15, 30, 65, 40)];
const MILLET = fao("Millet", [105, 140], [450, 650, "low"], [s(105, 15, 25, 40, 25), s(140, 20, 30, 55, 35)]);

export const REF_CROPS: RefCropSeed[] = [
  crop("rice", "Rice", ["Paddy"], "Poaceae", "clemson", fao("Rice", [90, 150], [450, 700, "high"]),
    "FAO gives no stage split for rice; the timeline shows key dates only."),
  crop("wheat", "Wheat", ["Gehun"], "Poaceae", "clemson", fao("Barley/Oats/Wheat", [120, 150], [450, 650, "low-medium"], CEREAL_STAGES)),
  crop("barley", "Barley", ["Jau"], "Poaceae", "clemson", fao("Barley/Oats/Wheat", [120, 150], [450, 650, "low-medium"], CEREAL_STAGES)),
  crop("maize", "Maize", ["Corn", "Makka"], "Poaceae", "clemson",
    fao("Maize, grain", [125, 180], [500, 800, "medium-high"], [s(125, 20, 35, 40, 30), s(180, 30, 50, 60, 40)])),
  crop("sweet-corn", "Sweet corn", ["Sweet maize"], "Poaceae", "clemson",
    fao("Maize, sweet", [80, 110], [500, 800, "medium-high"], [s(80, 20, 25, 25, 10), s(110, 20, 30, 50, 10)])),
  crop("sorghum", "Sorghum", ["Jowar", "Cholam"], "Poaceae", "botany",
    fao("Sorghum", [120, 130], [450, 650, "low"], [s(120, 20, 30, 40, 30), s(130, 20, 35, 45, 30)])),
  crop("ragi", "Finger millet", ["Ragi", "Nachni", "Kezhvaragu"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("bajra", "Pearl millet", ["Bajra", "Kambu"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("sugarcane", "Sugarcane", ["Ganna", "Karumbu"], "Poaceae", "clemson", fao("Sugarcane", [270, 365], [1500, 2500, "high"]),
    "FAO gives no stage split for sugarcane; the timeline shows key dates only."),
  crop("cotton", "Cotton", ["Kapas"], "Malvaceae", "clemson",
    fao("Cotton/Flax", [180, 195], [700, 1300, "low"], [s(180, 30, 50, 55, 45), s(195, 30, 50, 65, 50)])),
  crop("groundnut", "Groundnut", ["Peanut", "Moongphali"], "Leguminosae", "clemson",
    fao("Peanut/Groundnut", [130, 140], [500, 700, "low-medium"], [s(130, 25, 35, 45, 25), s(140, 30, 40, 45, 25)])),
  crop("soybean", "Soybean", ["Soya"], "Leguminosae", "clemson",
    fao("Soybean", [135, 150], [450, 700, "low-medium"], [s(135, 20, 30, 60, 25), s(150, 20, 30, 70, 30)])),
  crop("green-bean", "French bean (green)", ["Beans", "Green bean"], "Leguminosae", "clemson",
    fao("Bean/green", [75, 90], [300, 500, "medium-high"], [s(75, 15, 25, 25, 10), s(90, 20, 30, 30, 10)])),
  crop("dry-bean", "Dry bean", ["Rajma", "Kidney bean"], "Leguminosae", "clemson",
    fao("Bean/dry", [95, 110], [300, 500, "medium-high"], [s(95, 15, 25, 35, 20), s(110, 20, 30, 40, 20)])),
  crop("pea", "Pea", ["Matar"], "Leguminosae", "clemson",
    fao("Pea", [90, 100], [350, 500, "medium-high"], [s(90, 15, 25, 35, 15), s(100, 20, 30, 35, 15)])),
  crop("lentil", "Lentil", ["Masoor"], "Leguminosae", "botany",
    fao("Lentil", [150, 170], null, [s(150, 20, 30, 60, 40), s(170, 25, 35, 70, 40)])),
  crop("cabbage", "Cabbage", ["Patta gobi"], "Brassicaceae", "clemson",
    fao("Cabbage", [120, 140], [350, 500, "medium-high"], [s(120, 20, 25, 60, 15), s(140, 25, 30, 65, 20)])),
  crop("carrot", "Carrot", ["Gajar"], "Apiaceae", "clemson",
    fao("Carrot", [100, 150], null, [s(100, 20, 30, 30, 20), s(150, 25, 35, 70, 20)])),
  crop("radish", "Radish", ["Mooli"], "Brassicaceae", "clemson",
    fao("Radish", [35, 45], null, [s(35, 5, 10, 15, 5), s(40, 10, 10, 15, 5)])),
  crop("cucumber", "Cucumber", ["Kheera"], "Cucurbitaceae", "clemson",
    fao("Cucumber", [105, 130], null, [s(105, 20, 30, 40, 15), s(130, 25, 35, 50, 20)])),
  crop("melon", "Muskmelon", ["Melon", "Cantaloupe", "Kharbuja"], "Cucurbitaceae", "clemson",
    fao("Melon", [120, 160], [400, 600, "medium-high"], [s(120, 25, 35, 40, 20), s(160, 30, 45, 65, 20)])),
  crop("pumpkin", "Pumpkin / squash", ["Squash", "Zucchini", "Kaddu"], "Cucurbitaceae", "clemson",
    fao("Squash", [95, 120], null, [s(95, 20, 30, 30, 15), s(120, 25, 35, 35, 25)])),
  crop("brinjal", "Brinjal", ["Eggplant", "Baingan", "Kathirikai"], "Solanaceae", "clemson",
    fao("Eggplant", [130, 140], null, [s(130, 30, 40, 40, 20), s(140, 30, 40, 45, 25)])),
  crop("tomato", "Tomato", ["Tamatar", "Thakkali"], "Solanaceae", "clemson",
    fao("Tomato", [135, 180], [400, 800, "medium-high"], [s(135, 30, 40, 40, 25), s(180, 35, 45, 70, 30)]),
    "FAO notes the initial stage is shorter when seedlings are transplanted."),
  crop("chilli", "Chilli / capsicum", ["Chili", "Capsicum", "Pepper", "Mirchi", "Milagai"], "Solanaceae", "clemson",
    fao("Pepper", [120, 210], [600, 900, "medium-high"], [s(120, 25, 35, 40, 20), s(210, 30, 40, 110, 30)]),
    "FAO's 'Pepper' row covers Capsicum; chilli and capsicum share it."),
  crop("potato", "Potato", ["Aloo"], "Solanaceae", "clemson",
    fao("Potato", [105, 145], [500, 700, "high"], [s(105, 25, 30, 30, 20), s(145, 30, 35, 50, 30)])),
  crop("tobacco", "Tobacco", [], "Solanaceae", "clemson", fao("Tobacco", [130, 160], null)),
  crop("onion", "Onion", ["Pyaz", "Vengayam"], "Amaryllidaceae", "clemson",
    fao("Onion/dry", [150, 210], [350, 550, "medium-high"], [s(150, 15, 25, 70, 40), s(210, 20, 35, 110, 45)])),
  crop("spring-onion", "Spring onion", ["Green onion"], "Amaryllidaceae", "clemson",
    fao("Onion/green", [70, 95], [350, 550, "medium-high"], [s(70, 25, 30, 10, 5), s(95, 25, 40, 20, 10)])),
  crop("spinach", "Spinach", ["Palak"], "Amaranthaceae", "clemson",
    fao("Spinach", [60, 100], null, [s(60, 20, 20, 15, 5), s(100, 20, 30, 40, 10)])),
  crop("lettuce", "Lettuce", [], "Asteraceae", "clemson",
    fao("Lettuce", [75, 140], null, [s(75, 20, 30, 15, 10), s(140, 35, 50, 45, 10)])),
  crop("sunflower", "Sunflower", ["Surajmukhi"], "Asteraceae", "clemson",
    fao("Sunflower", [125, 130], [600, 1000, "low-medium"], [s(125, 20, 35, 45, 25), s(130, 25, 35, 45, 25)])),
  crop("sugarbeet", "Sugar beet", [], "Amaranthaceae", "clemson",
    fao("Sugarbeet", [160, 230], [550, 750, "low-medium"], [s(160, 25, 35, 60, 40), s(230, 45, 65, 80, 40)])),
  crop("banana", "Banana", ["Kela", "Vazhai"], "Musaceae", "botany", fao("Banana", [300, 365], [1200, 2200, "high"])),
  crop("turmeric", "Turmeric", ["Haldi", "Manjal"], "Zingiberaceae", "botany", none,
    "No verified duration, water or season data found yet; a supervisor must verify every turmeric plan."),
];

export interface RefCalendarSeed {
  cropId: string;
  level: "district" | "zone" | "state" | "national";
  state: string | null;
  districts: string[]; // empty = whole state (or whole country for national)
  excludeDistricts: string[];
  season: string;
  sowStart: string; // MM-DD
  sowEnd: string; // MM-DD, may be earlier than sowStart (window crosses the new year)
  durationText: string | null;
  waterRegime: "irrigated" | "rainfed" | null;
  variety: string | null;
  provisional: boolean;
  note: string | null;
  source: keyof typeof SOURCES;
}

const TN = "Tamil Nadu";
const cal = (
  cropId: string,
  season: string,
  sowStart: string,
  sowEnd: string,
  districts: string[],
  source: keyof typeof SOURCES,
  extra: Partial<RefCalendarSeed> = {},
): RefCalendarSeed => ({
  cropId,
  level: districts.length ? "district" : "state",
  state: TN,
  districts,
  excludeDistricts: [],
  season,
  sowStart,
  sowEnd,
  durationText: null,
  waterRegime: null,
  variety: null,
  provisional: false,
  note: null,
  source,
  ...extra,
});

export const REF_CALENDARS: RefCalendarSeed[] = [
  // Rice: TNAU "Month of sowing / Season / Duration / Districts" table.
  cal("rice", "Navarai", "12-01", "01-31", [
    "Tiruvallur", "Vellore", "Tiruvannamalai", "Cuddalore", "Villupuram", "Tiruchirapalli", "Perambalur", "Karur",
    "Nagapattinam", "Madurai", "Theni", "Salem", "Namakkal", "Dindigul", "Dharmapuri", "Coimbatore", "Erode", "Pudukkottai",
  ], "tnauRice", { durationText: "< 120 days" }),
  cal("rice", "Sornavari", "04-01", "05-31", [
    "Tiruvallur", "Vellore", "Tiruvannamalai", "Cuddalore", "Villupuram", "Namakkal", "Dharmapuri",
  ], "tnauRice", { durationText: "< 120 days" }),
  cal("rice", "Kar", "05-01", "06-30", [
    "Tirunelveli", "Kanyakumari", "Thoothukudi", "Erode", "Coimbatore", "Madurai", "Theni", "Dindigul", "Salem", "Namakkal", "Dharmapuri",
  ], "tnauRice", {
    durationText: "< 120 days",
    note: "Months taken from TNAU's zone-wise sowing list (Kar: May-June); the district table pairs Early Kar / Kar loosely.",
  }),
  cal("rice", "Kuruvai", "06-01", "07-31", [
    "Tiruchirapalli", "Perambalur", "Karur", "Thanjavur", "Nagapattinam", "Tiruvarur", "Pudukkottai", "Erode",
  ], "tnauRice", { durationText: "< 120 days" }),
  cal("rice", "Samba", "08-01", "08-31", [
    "Thanjavur", "Tiruvarur", "Nagapattinam", "Mayiladuthurai", "Tiruchirapalli", "Cuddalore", "Pudukkottai", "Ariyalur", "Villupuram", "Kanyakumari",
  ], "tnauRice", { durationText: "> 145 days" }),
  cal("rice", "Late Samba / Thaladi / Pishanam", "09-01", "10-31", [], "tnauRice", {
    durationText: "130 - 135 days",
    note: "TNAU: all rice growing districts of Tamil Nadu.",
  }),
  cal("rice", "Late Thaladi / Late Pishanam", "10-01", "11-30", [
    "Thanjavur", "Tiruvarur", "Nagapattinam", "Mayiladuthurai", "Tiruchirapalli", "Ariyalur", "Perambalur", "Cuddalore", "Karur",
    "Madurai", "Theni", "Dindigul", "Kanyakumari", "Tirunelveli", "Thoothukudi",
  ], "tnauRice", { durationText: "120 - 140 days" }),

  // Ragi: all districts except Kanyakumari and the Nilgiris.
  ...([
    ["Marghazipattam", "12-01", "01-31", "irrigated"],
    ["Chithiraipattam", "04-01", "05-31", "irrigated"],
    ["Adipattam", "06-01", "07-31", "rainfed"],
    ["Puratasipattam", "09-01", "10-31", "rainfed"],
  ] as const).map(([season, start, end, water]) =>
    cal("ragi", season, start, end, [], "tnauRagi", { waterRegime: water, excludeDistricts: ["Kanyakumari", "Nilgiris"] }),
  ),

  // Cotton.
  cal("cotton", "Winter irrigated", "08-01", "09-30", [
    "Coimbatore", "Erode", "Tiruppur", "Namakkal", "Salem", "Dharmapuri", "Krishnagiri", "Madurai", "Dindigul", "Theni",
    "Cuddalore", "Villupuram", "Tiruchirapalli", "Kallakurichi",
  ], "tnauCotton", { waterRegime: "irrigated", durationText: "150 - 160 days" }),
  cal("cotton", "Winter rainfed", "08-01", "09-30", ["Ariyalur", "Perambalur", "Salem", "Namakkal", "Kallakurichi"], "tnauCotton", {
    waterRegime: "rainfed",
    durationText: "140 - 150 days",
  }),
  cal("cotton", "Winter rainfed", "09-01", "10-31", [
    "Thoothukudi", "Tenkasi", "Madurai", "Ramanathapuram", "Virudhunagar", "Sivagangai",
  ], "tnauCotton", { waterRegime: "rainfed", durationText: "140 - 150 days" }),
  cal("cotton", "Summer irrigated", "02-01", "03-31", [
    "Erode", "Ramanathapuram", "Sivagangai", "Theni", "Salem", "Thoothukudi", "Virudhunagar", "Tirunelveli", "Tenkasi",
    "Madurai", "Dindigul", "Thanjavur", "Tiruchirapalli", "Tiruvarur",
  ], "tnauCotton", { waterRegime: "irrigated", durationText: "150 - 160 days" }),
  cal("cotton", "Rice fallow", "02-01", "03-31", [
    "Thanjavur", "Tiruvarur", "Nagapattinam", "Tiruchirapalli", "Perambalur", "Karur", "Cuddalore", "Villupuram",
  ], "tnauCotton", { durationText: "125 - 135 days", note: "TNAU: parts of Tiruchirappalli, Perambalur, Karur, Cuddalore and Villupuram." }),

  // Sugarcane: main season (three planting periods) across the state, special season in some districts.
  cal("sugarcane", "Main season (early)", "12-01", "01-31", [], "tnauSugarcane"),
  cal("sugarcane", "Main season (mid)", "02-15", "03-31", [], "tnauSugarcane"),
  cal("sugarcane", "Main season (late)", "04-15", "05-31", [], "tnauSugarcane"),
  cal("sugarcane", "Special season", "06-01", "07-31", [
    "Tiruchirapalli", "Perambalur", "Karur", "Salem", "Namakkal", "Coimbatore",
  ], "tnauSugarcane", { note: "TNAU's intro text says June - September; its season list says June - July. The shorter window is used." }),
];

export interface RefRotationSeed {
  kind: "same_family" | "after_legume";
  family: string | null; // null = any family
  effect: "caution" | "good";
  minGapYears: number | null;
  reason: string;
  provisional: boolean;
  source: keyof typeof SOURCES;
}

export const REF_ROTATION: RefRotationSeed[] = [
  {
    kind: "same_family",
    family: null,
    effect: "caution",
    minGapYears: 3,
    reason:
      "Crops of the same family are often hosts to the same soil-borne pathogens, insects and nematodes. " +
      "Grow a family in the same spot at most once every three years; four or five years is better.",
    provisional: false,
    source: "clemson",
  },
  {
    kind: "same_family",
    family: "Solanaceae",
    effect: "caution",
    minGapYears: 3,
    reason: "Tomato, pepper/chilli and brinjal are all Solanaceae and share many pests, so they should not follow each other.",
    provisional: false,
    source: "clemson",
  },
];

export interface RefSoilRangeSeed {
  parameter: "ph" | "organicCarbon" | "nitrogen" | "phosphorus" | "potassium";
  unit: string;
  lowBelow: number | null;
  highAbove: number | null;
  classes: Array<{ label: string; min: number | null; max: number | null }>;
  note: string | null;
  source: keyof typeof SOURCES;
}

export const REF_SOIL_RANGES: RefSoilRangeSeed[] = [
  {
    parameter: "organicCarbon",
    unit: "%",
    lowBelow: 0.5,
    highAbove: 0.75,
    classes: [],
    note: "The page prints the medium band as '0.5 - 7.5%', an evident typo for 0.75 given its high band of '> 0.75%'.",
    source: "tnauSoil",
  },
  { parameter: "nitrogen", unit: "kg/ha", lowBelow: 240, highAbove: 480, classes: [], note: "Available N.", source: "tnauSoil" },
  { parameter: "phosphorus", unit: "kg/ha", lowBelow: 11, highAbove: 22, classes: [], note: "Available P.", source: "tnauSoil" },
  { parameter: "potassium", unit: "kg/ha", lowBelow: 110, highAbove: 280, classes: [], note: "Available K.", source: "tnauSoil" },
  {
    parameter: "ph",
    unit: "pH",
    lowBelow: null,
    highAbove: null,
    classes: [
      { label: "Acidic", min: null, max: 6.0 },
      { label: "Normal to saline", min: 6.0, max: 8.5 },
      { label: "Tending to become alkaline", min: 8.5, max: 9.0 },
      { label: "Alkaline", min: 9.0, max: null },
    ],
    note: "TNAU lists 8.9 - 9.0 for 'tending to become alkaline' and leaves 8.5 - 8.9 unlabelled; that gap is joined to the band above it here.",
    source: "tnauSoil",
  },
];

/**
 * General activity schedule laid over the FAO growth stages. The day offsets
 * are scheduling guidance, not crop-specific agronomy; every generated plan
 * says so and goes to the supervisor, who adjusts it.
 */
export const TIMELINE_TEMPLATE_VERSION = "stage-schedule-1";

export const VERIFIED = VERIFIED_ON;
