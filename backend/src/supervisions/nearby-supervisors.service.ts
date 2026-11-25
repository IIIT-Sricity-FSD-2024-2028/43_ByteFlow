import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { SupervisorVerification } from "../verifications/entities/supervisor-verification.entity";
import { PlansService } from "../plans/plans.service";
import { FarmLocationService } from "../farm-weather/farm-location.service";
import {
  DISTANCE_TOLERANCE_KM,
  boundingBox,
  clampRadius,
  configuredRadiusKm,
  haversineKm,
  isValidCoordinates,
  parseCoordinate,
} from "../common/geo/distance";

/** Account statuses that make a supervisor unavailable. */
const BLOCKED_ACCOUNT_STATUSES = new Set([
  "blocked",
  "inactive",
  "suspended",
  "disabled",
  "deleted",
  "rejected",
  "pending_verification",
]);

export interface NearbyQuery {
  radiusKm?: number | string;
  limit?: number | string;
  offset?: number | string;
}

export interface NearbySupervisor {
  id: number;
  name: string | null;
  qualification: string | null;
  fieldOfStudy: string | null;
  institution: string | null;
  experienceYears: number | null;
  experience: string | null;
  expertise: string | null;
  certifications: any[];
  verificationStatus: string;
  serviceArea: string | null;
  /**
   * Locality-level only. A farmer never receives a supervisor's exact
   * coordinates, street address or PIN code — only the distance and the area.
   */
  workplaceLocality: string | null;
  workplaceCity: string | null;
  workplaceDistrict: string | null;
  workplaceState: string | null;
  distanceKm: number;
  planCount: number;
  availablePlanCount: number;
  minPrice: number | null;
  availableSlots: number | null;
  isFullyBooked: boolean;
}

function coordinatesFrom(user: User): { latitude: number; longitude: number } | null {
  const latitude = parseCoordinate(user.workplaceLatitude);
  const longitude = parseCoordinate(user.workplaceLongitude);
  if (latitude === null || longitude === null) return null;
  if (!isValidCoordinates(latitude, longitude)) return null;
  return { latitude, longitude };
}

function radiusLabel(radiusKm: number): string {
  return `${radiusKm} km`;
}

@Injectable()
export class NearbySupervisorsService {
  constructor(
    @InjectRepository(User)
    private readonly users: Repository<User>,
    @InjectRepository(SupervisorVerification)
    private readonly verifications: Repository<SupervisorVerification>,
    private readonly farmLocations: FarmLocationService,
    private readonly plansService: PlansService,
  ) {}

  /**
   * Supervisors whose verified workplace is within `radiusKm` of the farmer's
   * *persisted* farm location.
   *
   * The farmer identity comes from the caller (the authenticated session), so
   * there is no farmer id a client can swap to read someone else's location.
   * PostGIS is unavailable here, so the query uses an indexed bounding box and
   * then an exact Haversine filter — the box can only over-select, never drop a
   * genuine match.
   */
  async findNearby(farmerId: number, query: NearbyQuery = {}) {
    const maxRadiusKm = configuredRadiusKm();
    const radiusKm = clampRadius(query.radiusKm, maxRadiusKm);
    const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 100);
    const offset = Math.max(Number(query.offset) || 0, 0);

    const farm = await this.farmLocations.getCoordinates(farmerId);
    if (!farm) {
      // Explicit, actionable payload — not an empty list that looks like
      // "no supervisors exist".
      return {
        farmLocation: null,
        radiusKm,
        maxRadiusKm,
        total: 0,
        supervisors: [],
        message:
          "Save your farm location first. Nearby supervisors are matched against your confirmed farm coordinates.",
        requiresFarmLocation: true,
      };
    }

    const box = boundingBox(farm, radiusKm);
    const wrapped = box.minLongitude > box.maxLongitude;

    const candidates = await this.users
      .createQueryBuilder("u")
      .where("u.role = :role", { role: "Supervisor" })
      .andWhere("u.workplace_latitude IS NOT NULL")
      .andWhere("u.workplace_longitude IS NOT NULL")
      .andWhere("u.workplace_latitude BETWEEN :minLat AND :maxLat", {
        minLat: box.minLatitude,
        maxLat: box.maxLatitude,
      })
      .andWhere(
        wrapped
          ? "(u.workplace_longitude >= :minLon OR u.workplace_longitude <= :maxLon)"
          : "u.workplace_longitude BETWEEN :minLon AND :maxLon",
        { minLon: box.minLongitude, maxLon: box.maxLongitude },
      )
      .getMany();

    const emptyResponse = {
      farmLocation: farm,
      radiusKm,
      maxRadiusKm,
      total: 0,
      supervisors: [] as NearbySupervisor[],
      message: `No supervisors found within ${radiusLabel(radiusKm)} of your farm.`,
      requiresFarmLocation: false,
    };
    if (!candidates.length) return emptyResponse;

    const verifications = await this.verifications.find({
      where: candidates.map((u) => ({ userId: Number(u.id) })),
    });
    const verificationByUser = new Map(
      verifications.map((v) => [Number(v.userId), v]),
    );

    const scored: NearbySupervisor[] = [];
    for (const user of candidates) {
      const verification = verificationByUser.get(Number(user.id)) ?? null;
      if (!this.isEligible(user, verification)) continue;
      const workplace = coordinatesFrom(user);
      if (!workplace) continue;

      const distanceKm = haversineKm(farm, workplace);
      if (!Number.isFinite(distanceKm)) continue;
      if (distanceKm > radiusKm + DISTANCE_TOLERANCE_KM) continue;

      scored.push(await this.buildView(user, verification, distanceKm));
    }

    // Nearest first — the ordering the UI promises.
    scored.sort((a, b) => a.distanceKm - b.distanceKm);
    const total = scored.length;
    const page = scored.slice(offset, offset + limit);

    return {
      farmLocation: farm,
      radiusKm,
      maxRadiusKm,
      total,
      supervisors: page,
      message: total
        ? `${total} supervisor${total === 1 ? "" : "s"} within ${radiusLabel(radiusKm)} of your farm.`
        : `No supervisors found within ${radiusLabel(radiusKm)} of your farm.`,
      requiresFarmLocation: false,
    };
  }

  /**
   * Re-check one supervisor at selection time.
   *
   * The frontend's displayed distance is never trusted: the distance is
   * recomputed from the persisted farm location and the supervisor's persisted
   * workplace, and the same radius rule is applied.
   */
  async assertSelectable(
    farmerId: number,
    supervisorId: number,
    radiusKm: number = configuredRadiusKm(),
  ): Promise<{
    distanceKm: number;
    supervisor: User;
    verification: SupervisorVerification | null;
  }> {
    const farm = await this.farmLocations.getCoordinates(farmerId);
    if (!farm) {
      throw new BadRequestException(
        "Save your farm location before selecting a supervisor.",
      );
    }

    const supervisor = await this.users.findOne({
      where: { id: Number(supervisorId) },
    });
    if (!supervisor || supervisor.role !== ("Supervisor" as any)) {
      throw new NotFoundException(`Supervisor #${supervisorId} not found`);
    }
    const verification = await this.verifications.findOne({
      where: { userId: Number(supervisorId) },
    });
    if (!this.isEligible(supervisor, verification)) {
      throw new BadRequestException(
        "This supervisor is not currently available for new farmers.",
      );
    }

    const workplace = coordinatesFrom(supervisor);
    if (!workplace) {
      throw new BadRequestException(
        "This supervisor has no verified workplace location and cannot be selected.",
      );
    }

    const distanceKm = haversineKm(farm, workplace);
    const effectiveRadius = clampRadius(radiusKm);
    if (distanceKm > effectiveRadius + DISTANCE_TOLERANCE_KM) {
      throw new BadRequestException(
        `This supervisor is ${Math.round(distanceKm * 10) / 10} km from your farm, which is outside the ${radiusLabel(effectiveRadius)} service limit.`,
      );
    }

    return { distanceKm, supervisor, verification };
  }

  /**
   * Eligibility: active, approved, verified supervisor with a workplace.
   *
   * When a verification record exists, its state must also be VERIFIED. A
   * record that is pending, rejected, suspended or expired must never be shown
   * as a nearby supervisor, even if legacy account flags say otherwise.
   * Pre-verification legacy accounts without a record fall back to the
   * approval flags so an already-approved supervisor is not hidden.
   */
  isEligible(
    user: User,
    verification?: SupervisorVerification | null,
  ): boolean {
    if (!user) return false;
    if (user.role !== ("Supervisor" as any)) return false;
    if ((user as any).deletedAt) return false;
    if (user.isActive === false) return false;
    if ((user as any).isAvailable === false) return false;
    if (user.isVerified !== true) return false;
    if (user.approvedByAdmin !== true) return false;

    const accountStatus = String(user.status || "").toLowerCase();
    if (BLOCKED_ACCOUNT_STATUSES.has(accountStatus)) return false;

    if (verification) {
      if (String(verification.status) !== "VERIFIED") return false;
    }

    return coordinatesFrom(user) !== null;
  }

  private async buildView(
    user: User,
    verification: SupervisorVerification | null,
    distanceKm: number,
  ): Promise<NearbySupervisor> {
    const plans = await this.plansService
      .getPlansForSupervisor(Number(user.id))
      .catch(() => [] as any[]);
    const availablePlans = (plans || []).filter((p: any) => !p.isFull);
    const capacity = await this.plansService
      .getSupervisorCapacity(Number(user.id))
      .catch(() => ({ availableSlots: null, isFull: false } as any));

    const experienceYears =
      verification?.experienceYears !== null &&
      verification?.experienceYears !== undefined
        ? Number(verification.experienceYears)
        : null;

    return {
      id: Number(user.id),
      name:
        user.name ||
        `${user.firstName || ""} ${user.lastName || ""}`.trim() ||
        null,
      qualification: verification?.program || null,
      fieldOfStudy: verification?.specialization || null,
      institution: verification?.institutionName || null,
      experienceYears,
      experience: experienceYears !== null ? `${experienceYears} years` : null,
      expertise:
        [verification?.program, verification?.specialization]
          .filter(Boolean)
          .join(", ") ||
        user.field ||
        (Array.isArray(user.skills) ? user.skills.join(", ") : null),
      certifications: Array.isArray(verification?.certifications)
        ? verification.certifications
        : [],
      verificationStatus: verification?.status
        ? String(verification.status)
        : "VERIFIED",
      serviceArea: user.field || null,
      // Privacy: distance + locality only. The exact point, street address and
      // PIN stay on the administrator-only endpoints.
      workplaceLocality: user.workplaceLocality || null,
      workplaceCity: user.workplaceCity || null,
      workplaceDistrict: user.workplaceDistrict || null,
      workplaceState: user.workplaceState || null,
      distanceKm: Math.round(distanceKm * 10) / 10,
      planCount: (plans || []).length,
      availablePlanCount: availablePlans.length,
      minPrice: (plans || []).length
        ? Math.min(...(plans || []).map((p: any) => Number(p.price) || 0))
        : null,
      availableSlots: capacity?.availableSlots ?? null,
      isFullyBooked: Boolean(capacity?.isFull),
    };
  }
}
