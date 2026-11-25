/**
 * Seed catalogue for supervisor verification (version 2026.1).
 *
 * Degree nomenclature follows the ICAR / CUET-ICAR programme list. The
 * institution rows are the agricultural universities published on
 * https://www.icar.gov.in/en/list-agricultural-universities (visited
 * 2026-11-25). They are seeded as *listed* institutions, not as an
 * accreditation claim. The list is deliberately incomplete; the UI offers a
 * "not listed" fallback that flags the application for manual review.
 */

export const VERIFICATION_REFERENCE_VERSION = "2026.1";

export interface DegreeSeed {
  level: "UG" | "PG" | "PhD" | "Diploma";
  program: string;
  specialization?: string | null;
}

export interface InstitutionSeed {
  name: string;
  state: string;
  type: string;
  recognition?: string | null;
}

const ugPrograms = [
  "B.Sc. (Hons.) Agriculture",
  "B.Sc. (Hons.) Horticulture",
  "B.Sc. (Hons.) Forestry",
  "B.Sc. (Hons.) Sericulture",
  "B.F.Sc. (Bachelor of Fisheries Science)",
  "B.Sc. (Hons.) Community Science",
  "B.Sc. (Hons.) Food Nutrition & Dietetics",
  "B.Sc. (Hons.) Agri-Business Management",
  "B.Tech. Agricultural Engineering",
  "B.Tech. Dairy Technology",
  "B.Tech. Food Technology",
  "B.Tech. Biotechnology",
  "B.V.Sc. & A.H.",
  "Diploma in Agriculture",
  "Diploma in Horticulture",
];

const mscAgSpecializations = [
  "Agronomy",
  "Horticulture (Fruit Science)",
  "Horticulture (Vegetable Science)",
  "Plant Pathology",
  "Entomology",
  "Soil Science & Agricultural Chemistry",
  "Agricultural Economics",
  "Extension Education",
  "Genetics & Plant Breeding",
  "Plant Physiology",
  "Agricultural Statistics",
  "Agricultural Meteorology",
  "Agricultural Biotechnology",
  "Nematology",
];

const mscHortSpecializations = [
  "Fruit Science",
  "Vegetable Science",
  "Floriculture & Landscaping",
];

const mvscSpecializations = [
  "Animal Nutrition",
  "Animal Genetics & Breeding",
  "Veterinary Pathology",
  "Veterinary Microbiology",
  "Veterinary Public Health & Epidemiology",
  "Veterinary Surgery & Radiology",
  "Veterinary Gynaecology & Obstetrics",
];

const mtechAgEngSpecializations = [
  "Farm Machinery & Power Engineering",
  "Soil & Water Conservation Engineering",
  "Processing & Food Engineering",
];

const phdAgSpecializations = [
  "Agronomy",
  "Horticulture",
  "Plant Pathology",
  "Entomology",
  "Soil Science & Agricultural Chemistry",
  "Agricultural Economics",
  "Extension Education",
  "Genetics & Plant Breeding",
  "Plant Physiology",
  "Agricultural Biotechnology",
];

export const DEGREE_SEEDS: DegreeSeed[] = [
  ...ugPrograms.map((program) => ({
    level: (program.startsWith("Diploma") ? "Diploma" : "UG") as DegreeSeed["level"],
    program,
    specialization: null,
  })),
  ...mscAgSpecializations.map((specialization) => ({
    level: "PG" as const,
    program: "M.Sc. (Agriculture)",
    specialization,
  })),
  ...mscHortSpecializations.map((specialization) => ({
    level: "PG" as const,
    program: "M.Sc. (Horticulture)",
    specialization,
  })),
  ...mvscSpecializations.map((specialization) => ({
    level: "PG" as const,
    program: "M.V.Sc.",
    specialization,
  })),
  ...mtechAgEngSpecializations.map((specialization) => ({
    level: "PG" as const,
    program: "M.Tech. (Agricultural Engineering)",
    specialization,
  })),
  ...phdAgSpecializations.map((specialization) => ({
    level: "PhD" as const,
    program: "Ph.D. in Agriculture",
    specialization,
  })),
  { level: "PG", program: "MBA (Agri-Business)", specialization: null },
  { level: "PG", program: "M.F.Sc. (Master of Fisheries Science)", specialization: null },
  { level: "PG", program: "M.Sc. (Community Science)", specialization: null },
  { level: "PhD", program: "Ph.D. in Veterinary & Animal Science", specialization: null },
  { level: "PhD", program: "Ph.D. in Agricultural Engineering", specialization: null },
];

const SAU = "State Agricultural University";
const CAU = "Central Agricultural University";
const DEEMED = "Deemed University";
const STATE_VET = "State Veterinary University";
const STATE_HORT = "State Horticulture University";
const STATE_FISH = "State Fisheries University";
const CENTRAL_UNIV = "Central University";
const RECOGNITION = "ICAR agricultural university list";

export const INSTITUTION_SEEDS: InstitutionSeed[] = [
  { name: "Acharya NG Ranga Agricultural University", state: "Andhra Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Sri Venkateswara Veterinary University", state: "Andhra Pradesh", type: STATE_VET, recognition: RECOGNITION },
  { name: "Dr. YSR Horticulture University", state: "Andhra Pradesh", type: STATE_HORT, recognition: RECOGNITION },
  { name: "Andhra Pradesh Fisheries University", state: "Andhra Pradesh", type: STATE_FISH, recognition: RECOGNITION },
  { name: "Assam Agricultural University", state: "Assam", type: SAU, recognition: RECOGNITION },
  { name: "Bihar Agricultural University", state: "Bihar", type: SAU, recognition: RECOGNITION },
  { name: "Dr. RP Central Agricultural University", state: "Bihar", type: CAU, recognition: RECOGNITION },
  { name: "Bihar Animal Sciences University", state: "Bihar", type: STATE_VET, recognition: RECOGNITION },
  { name: "Indira Gandhi Krishi Vishwavidyalaya", state: "Chhattisgarh", type: SAU, recognition: RECOGNITION },
  { name: "Chhattisgarh Kamdhenu Vishwavidyalaya", state: "Chhattisgarh", type: STATE_VET, recognition: RECOGNITION },
  { name: "Mahatma Gandhi University of Horticulture & Forestry", state: "Chhattisgarh", type: STATE_HORT, recognition: RECOGNITION },
  { name: "Indian Agricultural Research Institute", state: "Delhi", type: DEEMED, recognition: RECOGNITION },
  { name: "Anand Agricultural University", state: "Gujarat", type: SAU, recognition: RECOGNITION },
  { name: "Junagadh Agricultural University", state: "Gujarat", type: SAU, recognition: RECOGNITION },
  { name: "Sardar Krushinagar Dantiwada Agricultural University", state: "Gujarat", type: SAU, recognition: RECOGNITION },
  { name: "Gujarat Natural Farming Sciences University", state: "Gujarat", type: SAU, recognition: RECOGNITION },
  { name: "Navsari Agricultural University", state: "Gujarat", type: SAU, recognition: RECOGNITION },
  { name: "Kamdhenu University", state: "Gujarat", type: STATE_VET, recognition: RECOGNITION },
  { name: "CCS Haryana Agricultural University", state: "Haryana", type: SAU, recognition: RECOGNITION },
  { name: "Lala Lajpat Rai Veterinary University", state: "Haryana", type: STATE_VET, recognition: RECOGNITION },
  { name: "National Dairy Research Institute", state: "Haryana", type: DEEMED, recognition: RECOGNITION },
  { name: "Haryana Horticulture University", state: "Haryana", type: STATE_HORT, recognition: RECOGNITION },
  { name: "CSK HP Krishi Vishwavidyalaya", state: "Himachal Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Dr. YS Parmar Horticulture University", state: "Himachal Pradesh", type: STATE_HORT, recognition: RECOGNITION },
  { name: "Sher-e-Kashmir University of Agricultural Sciences and Technology, Jammu", state: "Jammu and Kashmir", type: SAU, recognition: RECOGNITION },
  { name: "Sher-e-Kashmir University of Agricultural Sciences and Technology, Srinagar", state: "Jammu and Kashmir", type: SAU, recognition: RECOGNITION },
  { name: "Birsa Agricultural University", state: "Jharkhand", type: SAU, recognition: RECOGNITION },
  { name: "University of Agricultural Sciences, Bangalore", state: "Karnataka", type: SAU, recognition: RECOGNITION },
  { name: "University of Agricultural Sciences, Raichur", state: "Karnataka", type: SAU, recognition: RECOGNITION },
  { name: "University of Agricultural Sciences, Dharwad", state: "Karnataka", type: SAU, recognition: RECOGNITION },
  { name: "University of Agricultural and Horticultural Sciences, Shimoga", state: "Karnataka", type: SAU, recognition: RECOGNITION },
  { name: "Karnataka Veterinary, Animal and Fisheries Sciences University", state: "Karnataka", type: STATE_VET, recognition: RECOGNITION },
  { name: "University of Horticultural Sciences, Bagalkot", state: "Karnataka", type: STATE_HORT, recognition: RECOGNITION },
  { name: "Kerala Agricultural University", state: "Kerala", type: SAU, recognition: RECOGNITION },
  { name: "Kerala Veterinary and Animal Sciences University", state: "Kerala", type: STATE_VET, recognition: RECOGNITION },
  { name: "Kerala University of Fisheries and Ocean Studies", state: "Kerala", type: STATE_FISH, recognition: RECOGNITION },
  { name: "Jawaharlal Nehru Krishi Vishwa Vidyalaya", state: "Madhya Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Rajmata Vijayaraje Scindia Krishi Vishwa Vidyalaya", state: "Madhya Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Nanaji Deshmukh Veterinary Science University", state: "Madhya Pradesh", type: STATE_VET, recognition: RECOGNITION },
  { name: "Mahatma Phule Krishi Vidyapeeth", state: "Maharashtra", type: SAU, recognition: RECOGNITION },
  { name: "Dr. Panjabrao Deshmukh Krishi Vidyapeeth", state: "Maharashtra", type: SAU, recognition: RECOGNITION },
  { name: "Dr. Balasaheb Sawant Konkan Krishi Vidyapeeth", state: "Maharashtra", type: SAU, recognition: RECOGNITION },
  { name: "Maharashtra Animal and Fishery Sciences University", state: "Maharashtra", type: STATE_VET, recognition: RECOGNITION },
  { name: "Central Agricultural University", state: "Manipur", type: CAU, recognition: RECOGNITION },
  { name: "Nagaland University", state: "Nagaland", type: CENTRAL_UNIV, recognition: RECOGNITION },
  { name: "Odisha University of Agriculture and Technology", state: "Odisha", type: SAU, recognition: RECOGNITION },
  { name: "Punjab Agricultural University", state: "Punjab", type: SAU, recognition: RECOGNITION },
  { name: "Guru Angad Dev Veterinary and Animal Sciences University", state: "Punjab", type: STATE_VET, recognition: RECOGNITION },
  { name: "Agriculture University, Kota", state: "Rajasthan", type: SAU, recognition: RECOGNITION },
  { name: "Maharana Pratap University of Agriculture and Technology", state: "Rajasthan", type: SAU, recognition: RECOGNITION },
  { name: "Swami Keshwanand Rajasthan Agricultural University", state: "Rajasthan", type: SAU, recognition: RECOGNITION },
  { name: "Sri Karan Narendra Agriculture University", state: "Rajasthan", type: SAU, recognition: RECOGNITION },
  { name: "Tamil Nadu Agricultural University", state: "Tamil Nadu", type: SAU, recognition: RECOGNITION },
  { name: "Tamil Nadu Veterinary and Animal Sciences University", state: "Tamil Nadu", type: STATE_VET, recognition: RECOGNITION },
  { name: "Professor Jayashankar Telangana State Agricultural University", state: "Telangana", type: SAU, recognition: RECOGNITION },
  { name: "Chandra Shekhar Azad University of Agriculture and Technology", state: "Uttar Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Sardar Vallabhbhai Patel University of Agriculture and Technology", state: "Uttar Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Narendra Deva University of Agriculture and Technology", state: "Uttar Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Acharya Narendra Deva University of Agriculture and Technology", state: "Uttar Pradesh", type: SAU, recognition: RECOGNITION },
  { name: "Govind Ballabh Pant University of Agriculture and Technology", state: "Uttarakhand", type: SAU, recognition: RECOGNITION },
  { name: "Uttar Banga Krishi Viswavidyalaya", state: "West Bengal", type: SAU, recognition: RECOGNITION },
  { name: "Bidhan Chandra Krishi Viswavidyalaya", state: "West Bengal", type: SAU, recognition: RECOGNITION },
  { name: "West Bengal University of Animal and Fishery Sciences", state: "West Bengal", type: STATE_VET, recognition: RECOGNITION },
];
