import { parseCsv } from "./csv-import";

/**
 * Agricultural reference dataset (seed source for the ref_* tables).
 *
 * The crop list and sowing calendar are the project's 50-crop India calendar
 * (CROP_CALENDAR_CSV below, kept exactly as provided). Durations, water needs
 * and growth stages come from FAO and are cited. Nothing is estimated. Where no source was found the field is null and the
 * app shows "no data" instead of guessing. Add rows with the CSV importer
 * (scripts/import-crop-reference.ts) or by editing this file and bumping
 * DATASET_VERSION; the loader replaces the reference tables on the next start.
 */

export const DATASET_VERSION = "2026.11-2";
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
  tnauCropSelect: {
    title: "TNAU Agritech Portal, 'Criteria to select crops in sequence for rotational cropping'",
    url: "https://agritech.tnau.ac.in/agriculture/agri_cropselect.html",
  },
  tnauDrylandRotation: {
    title: "TNAU Agritech Portal, Dryland agriculture: 'Crop rotation'",
    url: "https://agritech.tnau.ac.in/agriculture/agri_majorareas_dryland_agromeasures_croprotation.html",
  },
  soilgrids: {
    title: "ISRIC SoilGrids 2.0 (250 m global soil map, CC BY 4.0), topsoil 0–15 cm",
    url: "https://soilgrids.org",
  },
  cropCalendar: {
    title: "ByteFlow India crop sowing calendar (50 crops, provided by the project team)",
    url: "",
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

/**
 * The 50 crops of the project's crop calendar, numbered as in the CSV.
 * Ids of crops that existed before are kept so saved plans still resolve.
 * FAO data is attached only where FAO lists the crop; otherwise it is null
 * and the timeline shows key dates only.
 */
export const REF_CROPS: RefCropSeed[] = [
  crop("rice", "Rice (Paddy)", ["Paddy", "Dhan", "Nel"], "Poaceae", "clemson", fao("Rice", [90, 150], [450, 700, "high"]),
    "FAO gives no stage split for rice; the timeline shows key dates only."),
  crop("wheat", "Wheat", ["Gehun"], "Poaceae", "clemson", fao("Barley/Oats/Wheat", [120, 150], [450, 650, "low-medium"], CEREAL_STAGES)),
  crop("maize", "Maize (Corn)", ["Corn", "Makka"], "Poaceae", "clemson",
    fao("Maize, grain", [125, 180], [500, 800, "medium-high"], [s(125, 20, 35, 40, 30), s(180, 30, 50, 60, 40)])),
  crop("bajra", "Bajra (Pearl Millet)", ["Pearl millet", "Kambu"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("sorghum", "Jowar (Sorghum)", ["Sorghum", "Cholam"], "Poaceae", "botany",
    fao("Sorghum", [120, 130], [450, 650, "low"], [s(120, 20, 30, 40, 30), s(130, 20, 35, 45, 30)])),
  crop("ragi", "Ragi (Finger Millet)", ["Finger millet", "Nachni", "Kezhvaragu"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("barley", "Barley", ["Jau"], "Poaceae", "clemson", fao("Barley/Oats/Wheat", [120, 150], [450, 650, "low-medium"], CEREAL_STAGES)),
  crop("oats", "Oats", ["Jai"], "Poaceae", "botany", fao("Barley/Oats/Wheat", [120, 150], [450, 650, "low-medium"], CEREAL_STAGES)),
  crop("foxtail-millet", "Foxtail Millet", ["Kangni", "Thinai"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("little-millet", "Little Millet", ["Kutki", "Samai"], "Poaceae", "botany", MILLET,
    "FAO lists 'Millet' without naming the species."),
  crop("chickpea", "Gram (Chickpea)", ["Chana", "Bengal gram", "Kadalai"], "Leguminosae", "botany", none,
    "FAO lists no duration for chickpea; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("pigeon-pea", "Pigeon Pea (Arhar/Tur)", ["Arhar", "Tur", "Red gram", "Thuvarai"], "Leguminosae", "botany", none,
    "FAO lists no duration for pigeon pea; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("green-gram", "Green Gram (Moong)", ["Moong", "Pasipayaru"], "Leguminosae", "botany", none,
    "FAO lists no duration for green gram; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("black-gram", "Black Gram (Urad)", ["Urad", "Ulundhu"], "Leguminosae", "botany", none,
    "FAO lists no duration for black gram; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("lentil", "Lentil (Masoor)", ["Masoor"], "Leguminosae", "botany",
    fao("Lentil", [150, 170], null, [s(150, 20, 30, 60, 40), s(170, 25, 35, 70, 40)])),
  crop("pea", "Field Pea", ["Pea", "Matar"], "Leguminosae", "clemson",
    fao("Pea", [90, 100], [350, 500, "medium-high"], [s(90, 15, 25, 35, 15), s(100, 20, 30, 35, 15)])),
  crop("cowpea", "Cowpea (Lobia)", ["Lobia", "Karamani"], "Leguminosae", "botany", none,
    "FAO lists no duration for cowpea; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("horse-gram", "Horse Gram (Kulthi)", ["Kulthi", "Kollu"], "Leguminosae", "botany", none,
    "FAO lists no duration for horse gram; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("dry-bean", "Kidney Beans (Rajma)", ["Rajma", "Kidney bean", "Dry bean"], "Leguminosae", "clemson",
    fao("Bean/dry", [95, 110], [300, 500, "medium-high"], [s(95, 15, 25, 35, 20), s(110, 20, 30, 40, 20)])),
  crop("moth-bean", "Moth Bean", ["Matki", "Moth"], "Leguminosae", "botany", none,
    "FAO lists no duration for moth bean; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("groundnut", "Groundnut (Peanut)", ["Peanut", "Moongphali"], "Leguminosae", "clemson",
    fao("Peanut/Groundnut", [130, 140], [500, 700, "low-medium"], [s(130, 25, 35, 45, 25), s(140, 30, 40, 45, 25)])),
  crop("mustard", "Mustard", ["Sarson", "Rai", "Kadugu"], "Brassicaceae", "botany", none,
    "FAO lists no duration for mustard; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("soybean", "Soybean", ["Soya"], "Leguminosae", "clemson",
    fao("Soybean", [135, 150], [450, 700, "low-medium"], [s(135, 20, 30, 60, 25), s(150, 20, 30, 70, 30)])),
  crop("sunflower", "Sunflower", ["Surajmukhi"], "Asteraceae", "clemson",
    fao("Sunflower", [125, 130], [600, 1000, "low-medium"], [s(125, 20, 35, 45, 25), s(130, 25, 35, 45, 25)])),
  crop("sesame", "Sesame (Til)", ["Til", "Gingelly", "Ellu"], "Pedaliaceae", "botany", none,
    "FAO lists no duration for sesame; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("safflower", "Safflower", ["Kusum"], "Asteraceae", "botany", none,
    "FAO lists no duration for safflower; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("linseed", "Linseed (Flaxseed)", ["Flaxseed", "Alsi"], "Linaceae", "botany",
    fao("Cotton/Flax", [180, 195], null, [s(180, 30, 50, 55, 45), s(195, 30, 50, 65, 50)]),
    "FAO gives one row for cotton and flax; linseed uses it."),
  crop("castor", "Castor", ["Arandi", "Amanakku"], "Euphorbiaceae", "botany", none,
    "FAO lists no duration for castor; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("niger", "Niger Seed", ["Ramtil", "Niger"], "Asteraceae", "botany", none,
    "FAO lists no duration for niger; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("cotton", "Cotton", ["Kapas"], "Malvaceae", "clemson",
    fao("Cotton/Flax", [180, 195], [700, 1300, "low"], [s(180, 30, 50, 55, 45), s(195, 30, 50, 65, 50)])),
  crop("sugarcane", "Sugarcane", ["Ganna", "Karumbu"], "Poaceae", "clemson", fao("Sugarcane", [270, 365], [1500, 2500, "high"]),
    "FAO gives no stage split for sugarcane; the timeline shows key dates only."),
  crop("jute", "Jute", ["Pat", "Patsan"], "Malvaceae", "botany", none,
    "FAO lists no duration for jute; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("tobacco", "Tobacco", [], "Solanaceae", "clemson", fao("Tobacco", [130, 160], null)),
  crop("potato", "Potato", ["Aloo"], "Solanaceae", "clemson",
    fao("Potato", [105, 145], [500, 700, "high"], [s(105, 25, 30, 30, 20), s(145, 30, 35, 50, 30)])),
  crop("onion", "Onion", ["Pyaz", "Vengayam"], "Amaryllidaceae", "clemson",
    fao("Onion/dry", [150, 210], [350, 550, "medium-high"], [s(150, 15, 25, 70, 40), s(210, 20, 35, 110, 45)])),
  crop("tomato", "Tomato", ["Tamatar", "Thakkali"], "Solanaceae", "clemson",
    fao("Tomato", [135, 180], [400, 800, "medium-high"], [s(135, 30, 40, 40, 25), s(180, 35, 45, 70, 30)]),
    "FAO notes the initial stage is shorter when seedlings are transplanted."),
  crop("brinjal", "Brinjal (Eggplant)", ["Eggplant", "Baingan", "Kathirikai"], "Solanaceae", "clemson",
    fao("Eggplant", [130, 140], null, [s(130, 30, 40, 40, 20), s(140, 30, 40, 45, 25)])),
  crop("okra", "Okra (Bhindi)", ["Bhindi", "Lady's finger", "Vendakkai"], "Malvaceae", "botany", none,
    "FAO lists no duration for okra; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("cabbage", "Cabbage", ["Patta gobi"], "Brassicaceae", "clemson",
    fao("Cabbage", [120, 140], [350, 500, "medium-high"], [s(120, 20, 25, 60, 15), s(140, 25, 30, 65, 20)])),
  crop("cauliflower", "Cauliflower", ["Phool gobi"], "Brassicaceae", "botany", none,
    "FAO lists no duration for cauliflower; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("carrot", "Carrot", ["Gajar"], "Apiaceae", "clemson",
    fao("Carrot", [100, 150], null, [s(100, 20, 30, 30, 20), s(150, 25, 35, 70, 20)])),
  crop("radish", "Radish", ["Mooli"], "Brassicaceae", "clemson",
    fao("Radish", [35, 45], null, [s(35, 5, 10, 15, 5), s(40, 10, 10, 15, 5)])),
  crop("cucumber", "Cucumber", ["Kheera"], "Cucurbitaceae", "clemson",
    fao("Cucumber", [105, 130], null, [s(105, 20, 30, 40, 15), s(130, 25, 35, 50, 20)])),
  crop("watermelon", "Watermelon", ["Tarbooz"], "Cucurbitaceae", "botany", none,
    "FAO lists no duration for watermelon; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("melon", "Muskmelon", ["Melon", "Kharbuja"], "Cucurbitaceae", "clemson",
    fao("Melon", [120, 160], [400, 600, "medium-high"], [s(120, 25, 35, 40, 20), s(160, 30, 45, 65, 20)])),
  crop("pumpkin", "Pumpkin", ["Kaddu", "Squash"], "Cucurbitaceae", "clemson",
    fao("Squash", [95, 120], null, [s(95, 20, 30, 30, 15), s(120, 25, 35, 35, 25)]),
    "FAO's 'Squash' row is used for pumpkin."),
  crop("bitter-gourd", "Bitter Gourd", ["Karela", "Pavakkai"], "Cucurbitaceae", "botany", none,
    "FAO lists no duration for bitter gourd; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("bottle-gourd", "Bottle Gourd", ["Lauki", "Sorakkai"], "Cucurbitaceae", "botany", none,
    "FAO lists no duration for bottle gourd; the timeline shows key dates only and the supervisor sets the harvest date."),
  crop("chilli", "Chilli", ["Chili", "Mirchi", "Milagai", "Capsicum"], "Solanaceae", "clemson",
    fao("Pepper", [120, 210], [600, 900, "medium-high"], [s(120, 25, 35, 40, 20), s(210, 30, 40, 110, 30)]),
    "FAO's 'Pepper' row covers Capsicum, which includes chilli."),
  crop("turmeric", "Turmeric", ["Haldi", "Manjal"], "Zingiberaceae", "botany", none,
    "FAO lists no duration for turmeric; the timeline shows key dates only and the supervisor sets the harvest date."),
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

/**
 * The project's India crop sowing calendar, exactly as provided.
 * "No" is the crop's number in REF_CROPS (same order).
 */
export const CROP_CALENDAR_CSV = `No,Crop,Season,Sowing Start Month,Sowing End Month
1,Rice (Paddy),Kharif,June,July
1,Rice (Paddy),Rabi,November,December
1,Rice (Paddy),Zaid,February,April
2,Wheat,Rabi,October,December
3,Maize (Corn),Kharif,June,July
3,Maize (Corn),Rabi,October,November
3,Maize (Corn),Zaid,February,March
4,Bajra (Pearl Millet),Kharif,June,July
4,Bajra (Pearl Millet),Zaid,February,March
5,Jowar (Sorghum),Kharif,June,July
5,Jowar (Sorghum),Rabi,September,October
6,Ragi (Finger Millet),Kharif,June,August
6,Ragi (Finger Millet),Rabi,September,November
7,Barley,Rabi,October,November
8,Oats,Rabi,October,November
9,Foxtail Millet,Kharif,June,July
10,Little Millet,Kharif,June,July
11,Gram (Chickpea),Rabi,October,November
12,Pigeon Pea (Arhar/Tur),Kharif,June,July
13,Green Gram (Moong),Kharif,June,July
13,Green Gram (Moong),Zaid,March,April
14,Black Gram (Urad),Kharif,June,July
14,Black Gram (Urad),Rabi,September,November
14,Black Gram (Urad),Zaid,March,April
15,Lentil (Masoor),Rabi,October,November
16,Field Pea,Rabi,October,November
17,Cowpea (Lobia),Kharif,June,July
17,Cowpea (Lobia),Zaid,February,April
18,Horse Gram (Kulthi),Kharif,June,August
18,Horse Gram (Kulthi),Rabi,September,November
19,Kidney Beans (Rajma),Kharif,May,July
19,Kidney Beans (Rajma),Rabi,October,November
20,Moth Bean,Kharif,June,July
21,Groundnut (Peanut),Kharif,June,July
21,Groundnut (Peanut),Rabi,October,November
21,Groundnut (Peanut),Zaid,January,March
22,Mustard,Rabi,October,November
23,Soybean,Kharif,June,July
24,Sunflower,Kharif,June,July
24,Sunflower,Rabi,October,November
24,Sunflower,Zaid,January,March
25,Sesame (Til),Kharif,June,July
25,Sesame (Til),Rabi,September,November
25,Sesame (Til),Zaid,February,March
26,Safflower,Rabi,September,November
27,Linseed (Flaxseed),Rabi,October,November
28,Castor,Kharif,July,August
29,Niger Seed,Kharif,June,August
30,Cotton,Kharif,April,July
31,Sugarcane,Spring,February,March
31,Sugarcane,Autumn,September,October
31,Sugarcane,Adsali,July,August
31,Sugarcane,Suru,January,February
32,Jute,Kharif,March,May
33,Tobacco,Kharif,June,August
33,Tobacco,Rabi,October,December
34,Potato,Rabi,October,November
34,Potato,Zaid,January,March
35,Onion,Kharif,May,July
35,Onion,Rabi,October,December
36,Tomato,Kharif,June,August
36,Tomato,Rabi,October,November
36,Tomato,Zaid,January,March
37,Brinjal (Eggplant),Kharif,June,August
37,Brinjal (Eggplant),Rabi,September,November
37,Brinjal (Eggplant),Zaid,January,March
38,Okra (Bhindi),Kharif,June,July
38,Okra (Bhindi),Zaid,February,March
39,Cabbage,Rabi,September,November
40,Cauliflower,Rabi,September,November
41,Carrot,Rabi,October,December
42,Radish,Rabi,September,December
42,Radish,Zaid,February,April
43,Cucumber,Kharif,June,July
43,Cucumber,Zaid,February,April
44,Watermelon,Zaid,January,March
45,Muskmelon,Zaid,February,March
46,Pumpkin,Kharif,June,July
46,Pumpkin,Zaid,January,March
47,Bitter Gourd,Kharif,June,July
47,Bitter Gourd,Zaid,January,March
48,Bottle Gourd,Kharif,June,July
48,Bottle Gourd,Zaid,January,March
49,Chilli,Kharif,June,July
49,Chilli,Rabi,September,November
50,Turmeric,Kharif,April,June
`;

const MONTH_NAMES = [
  "january", "february", "march", "april", "may", "june",
  "july", "august", "september", "october", "november", "december",
];
// February ends on the 29th; windowOccurrences() uses the 28th in other years.
const MONTH_LAST_DAY = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

function monthNumber(name: string): number {
  const index = MONTH_NAMES.indexOf(name.trim().toLowerCase());
  if (index < 0) throw new Error(`Crop calendar: unknown month "${name}"`);
  return index + 1;
}
const pad = (n: number) => String(n).padStart(2, "0");

/** One national calendar row per CSV line: the start month's 1st day to the end month's last day. */
export const REF_CALENDARS: RefCalendarSeed[] = parseCsv(CROP_CALENDAR_CSV).map((line) => {
  const crop = REF_CROPS[Number(line.no) - 1];
  if (!crop || crop.name !== line.crop) {
    throw new Error(`Crop calendar row ${line.no} (${line.crop}) does not match the crop list`);
  }
  const start = monthNumber(line.sowing_start_month);
  const end = monthNumber(line.sowing_end_month);
  return {
    cropId: crop.id,
    level: "national",
    state: null,
    districts: [],
    excludeDistricts: [],
    season: line.season.trim(),
    sowStart: `${pad(start)}-01`,
    sowEnd: `${pad(end)}-${pad(MONTH_LAST_DAY[end - 1])}`,
    durationText: null,
    waterRegime: null,
    variety: null,
    provisional: false,
    note: null,
    source: "cropCalendar",
  };
});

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
