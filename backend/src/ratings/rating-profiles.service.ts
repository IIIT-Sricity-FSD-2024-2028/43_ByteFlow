import { Injectable } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { User } from "../users/entities/user.entity";
import { RatingProfile } from "./entities/rating-profile.entity";
import { DEFAULT_INITIAL_RATING } from "./entities/rating.enums";

/** Roles that participate in the reciprocal rating system. */
const RATED_ROLES = new Set(["Farmer", "Supervisor", "Worker"]);

/**
 * Owns creation and lookup of per-user rating profiles.
 *
 * Profiles are provisioned for existing users by the ratings migration and for
 * newly created users by UsersService. `ensureProfile` is idempotent and safe
 * under concurrent creation (the unique index on user_id wins the race).
 */
@Injectable()
export class RatingProfilesService {
  constructor(
    @InjectRepository(RatingProfile)
    private readonly profiles: Repository<RatingProfile>,
    @InjectRepository(User)
    private readonly users: Repository<User>,
  ) {}

  isRatedRole(role?: string | null): boolean {
    return Boolean(role) && RATED_ROLES.has(String(role));
  }

  async ensureProfile(
    userId: number,
    role?: string | null,
  ): Promise<RatingProfile | null> {
    const id = Number(userId);
    if (!Number.isFinite(id) || id <= 0) return null;

    const existing = await this.profiles.findOne({ where: { userId: id } });
    if (existing) return existing;

    let resolvedRole = role ? String(role) : undefined;
    if (!this.isRatedRole(resolvedRole)) {
      const user = await this.users.findOne({ where: { id } });
      resolvedRole = user?.role ? String(user.role) : undefined;
    }
    // Admins and unrated roles deliberately have no rating profile.
    if (!this.isRatedRole(resolvedRole)) return null;

    try {
      return await this.profiles.save(
        this.profiles.create({
          userId: id,
          role: resolvedRole as string,
          ratingScore: DEFAULT_INITIAL_RATING,
          initialScore: DEFAULT_INITIAL_RATING,
        }),
      );
    } catch (error) {
      // Lost a race against a concurrent provisioning call: return the winner.
      const again = await this.profiles.findOne({ where: { userId: id } });
      if (again) return again;
      throw error;
    }
  }

  async getProfile(userId: number): Promise<RatingProfile | null> {
    const id = Number(userId);
    if (!Number.isFinite(id) || id <= 0) return null;
    return this.profiles.findOne({ where: { userId: id } });
  }

  /**
   * Current score, or the initial score for a genuinely new/unprovisioned user.
   * Never invents a value for an existing profile.
   */
  async getScore(userId: number): Promise<number> {
    const profile = await this.getProfile(userId);
    return profile ? Number(profile.ratingScore) : DEFAULT_INITIAL_RATING;
  }
}
