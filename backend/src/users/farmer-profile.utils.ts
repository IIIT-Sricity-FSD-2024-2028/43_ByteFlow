import { BadRequestException, ForbiddenException } from "@nestjs/common";
import { AREA_UNITS, isAreaUnit, registeredLand } from "../common/land/land-area";
import { UserRole } from "../common/enums/role.enum";

const DEFAULT_AREA_UNIT = "Acres";

/** The unit written into a value wins ("5 Acres"); otherwise the unit field, else acres. */
function areaUnitOf(value: unknown, unit: unknown): string {
  return /acres?$/i.test(String(value ?? "").trim()) ? "Acres" : isAreaUnit(unit) ? String(unit) : DEFAULT_AREA_UNIT;
}

/** Roles that may edit any farmer's profile. */
const PROFILE_ADMIN_ROLES = new Set<string>([UserRole.ADMIN, UserRole.SUPERUSER]);

/** Keys the client may never set inside the profile JSON. */
const BLOCKED_KEYS = new Set([
  "__proto__",
  "constructor",
  "prototype",
  "id",
  "role",
  "status",
  "password",
  "tokenVersion",
  "farmerProfileCompleted",
  "assignedSupervisorId",
  "assignedFarmerId",
  "paymentStatus",
]);

type Requester = { id?: number; role?: string } | null | undefined;

/** The "me/profile" routes need a signed-in user with a known id. */
export function assertCanAccessOwnProfile(user: any): void {
  const id = Number(user?.id || user?.sub);
  if (!user || !Number.isInteger(id) || id <= 0) {
    throw new ForbiddenException("Sign in to view your profile.");
  }
}

/** A farmer may edit only their own farm profile; admins may edit any. */
export function assertCanUpdateFarmerProfile(requester: Requester, targetId: number): void {
  const role = String(requester?.role || "");
  if (PROFILE_ADMIN_ROLES.has(role)) return;
  if (role !== UserRole.FARMER) {
    throw new ForbiddenException("Only farmers can update a farmer profile.");
  }
  if (Number(requester?.id) !== Number(targetId)) {
    throw new ForbiddenException("You can only update your own farm profile.");
  }
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function cleanText(value: unknown, max = 200): string {
  return String(value ?? "").trim().replace(/\s+/g, " ").slice(0, max);
}

/**
 * Merges the submitted fields over the saved profile.
 * Returns the new profile JSON and the account columns (name, phone)
 * that must change with it.
 */
export function prepareFarmerProfileUpdate(
  savedProfile: any,
  profileData: any,
): { profile: Record<string, any>; userChanges: Record<string, any> } {
  if (!isPlainObject(profileData)) {
    throw new BadRequestException("Profile details are required.");
  }

  const profile: Record<string, any> = isPlainObject(savedProfile) ? { ...savedProfile } : {};
  for (const [key, value] of Object.entries(profileData)) {
    if (!BLOCKED_KEYS.has(key)) profile[key] = value;
  }
  // The login email is changed from account settings, not from the farm profile.
  delete profile.email;

  if (profileData.location !== undefined) {
    if (!isPlainObject(profileData.location)) {
      throw new BadRequestException("Location must have village, district, state and PIN code.");
    }
    const saved = isPlainObject(savedProfile?.location) ? savedProfile.location : {};
    const location = { ...saved };
    for (const key of ["villageTown", "district", "state", "pinCode"]) {
      if (profileData.location[key] !== undefined) location[key] = cleanText(profileData.location[key], 100);
    }
    if (location.pinCode && !/^\d{6}$/.test(location.pinCode)) {
      throw new BadRequestException("PIN code must be 6 digits.");
    }
    profile.location = location;
  }

  if (profileData.farmArea !== undefined && profileData.farmArea !== "") {
    const area = parseFloat(String(profileData.farmArea));
    if (!Number.isFinite(area) || area <= 0) {
      throw new BadRequestException("Farm area must be a number greater than 0.");
    }
    if (!isAreaUnit(profileData.farmAreaUnit ?? profile.farmAreaUnit ?? DEFAULT_AREA_UNIT)) {
      throw new BadRequestException(`Farm area unit must be one of: ${AREA_UNITS.join(", ")}.`);
    }
    // Keep text such as "5 Acres" as sent; numbers stay numbers.
    profile.farmArea = typeof profileData.farmArea === "number" ? area : profileData.farmArea;
    profile.farmAreaUnit = areaUnitOf(profileData.farmArea, profileData.farmAreaUnit ?? profile.farmAreaUnit);
  }

  // Every farm profile must say how much land the farmer holds: it is what the
  // crop plans are checked against. Older profiles saved before this are asked
  // to add it the next time any farm detail is saved.
  if (registeredLand(profile) === null) {
    throw new BadRequestException(
      "Add your total land area (in acres, hectares or gunta) to your farm profile. " +
        "It is needed to make sure the crops you plan fit on your land.",
    );
  }

  if (profileData.crops !== undefined && !Array.isArray(profileData.crops)) {
    throw new BadRequestException("Crops must be a list.");
  }

  const userChanges: Record<string, any> = {};
  if (profileData.fullName !== undefined) {
    const name = cleanText(profileData.fullName, 80);
    if (name.length < 2) throw new BadRequestException("Name must be at least 2 characters.");
    profile.fullName = name;
    userChanges.name = name;
    const [firstName, ...rest] = name.split(" ");
    userChanges.firstName = firstName;
    userChanges.lastName = rest.join(" ") || null;
  }
  if (profileData.phone !== undefined) {
    const phone = cleanText(profileData.phone, 20);
    if (!/^[0-9+\-\s()]{7,20}$/.test(phone)) {
      throw new BadRequestException("Enter a valid phone number.");
    }
    profile.phone = phone;
    userChanges.phone = phone;
  }

  return { profile, userChanges };
}
