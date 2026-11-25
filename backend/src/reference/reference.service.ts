import { Injectable, Logger, OnModuleInit } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { ReferenceDegree } from "./entities/reference-degree.entity";
import { ReferenceInstitution } from "./entities/reference-institution.entity";
import { INDIAN_STATES } from "../verifications/verification.constants";
import {
  DEGREE_SEEDS,
  INSTITUTION_SEEDS,
  VERIFICATION_REFERENCE_VERSION,
} from "./verification-reference.data";

const SOURCE = "ICAR / CUET-ICAR programme nomenclature";

@Injectable()
export class ReferenceService implements OnModuleInit {
  private readonly logger = new Logger(ReferenceService.name);
  private seeded = false;

  constructor(
    @InjectRepository(ReferenceDegree)
    private readonly degrees: Repository<ReferenceDegree>,
    @InjectRepository(ReferenceInstitution)
    private readonly institutions: Repository<ReferenceInstitution>,
  ) {}

  /**
   * Seed on boot. Idempotent: rows are matched on their natural key and only
   * inserted when missing, so restarting the backend never duplicates the
   * catalogue and a yearly refresh only adds what the new dataset version
   * introduced. A failure here must not stop the API from starting — the
   * reference endpoints then simply return whatever is already stored.
   */
  async onModuleInit(): Promise<void> {
    if (process.env.VERIFICATION_REFERENCE_SEED === "false") return;
    try {
      await this.seedReferenceData();
    } catch (error) {
      this.logger.warn(
        `Reference data seed skipped: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async seedReferenceData(): Promise<{ degrees: number; institutions: number }> {
    if (this.seeded) {
      return { degrees: 0, institutions: 0 };
    }

    const existingDegrees = await this.degrees.find({
      where: { datasetVersion: VERIFICATION_REFERENCE_VERSION },
    });
    const degreeKeys = new Set(
      existingDegrees.map((d) =>
        [
          String(d.level).toLowerCase(),
          String(d.program).toLowerCase(),
          String(d.specialization || "").toLowerCase(),
        ].join("|"),
      ),
    );
    const newDegrees = DEGREE_SEEDS.filter(
      (d) =>
        !degreeKeys.has(
          [
            d.level.toLowerCase(),
            d.program.toLowerCase(),
            String(d.specialization || "").toLowerCase(),
          ].join("|"),
        ),
    ).map((d) =>
      this.degrees.create({
        level: d.level,
        program: d.program,
        specialization: d.specialization ?? null,
        active: true,
        source: SOURCE,
        datasetVersion: VERIFICATION_REFERENCE_VERSION,
      }),
    );
    if (newDegrees.length) {
      await this.degrees
        .createQueryBuilder()
        .insert()
        .into(ReferenceDegree)
        .values(newDegrees)
        .orIgnore()
        .execute();
    }

    const existingInstitutions = await this.institutions.find({
      where: { datasetVersion: VERIFICATION_REFERENCE_VERSION },
    });
    const institutionKeys = new Set(
      existingInstitutions.map((i) => `${i.name}|${i.state}`),
    );
    const newInstitutions = INSTITUTION_SEEDS.filter(
      (i) => !institutionKeys.has(`${i.name}|${i.state}`),
    ).map((i) =>
      this.institutions.create({
        name: i.name,
        state: i.state,
        type: i.type,
        recognition: i.recognition ?? null,
        active: true,
        source: SOURCE,
        datasetVersion: VERIFICATION_REFERENCE_VERSION,
      }),
    );
    if (newInstitutions.length) {
      await this.institutions
        .createQueryBuilder()
        .insert()
        .into(ReferenceInstitution)
        .values(newInstitutions)
        .orIgnore()
        .execute();
    }

    this.seeded = true;
    return {
      degrees: newDegrees.length,
      institutions: newInstitutions.length,
    };
  }

  async listDegrees(options: {
    level?: string;
    q?: string;
    includeInactive?: boolean;
  } = {}): Promise<ReferenceDegree[]> {
    const qb = this.degrees.createQueryBuilder("d");
    if (!options.includeInactive) qb.andWhere("d.active = true");
    if (options.level) qb.andWhere("d.level = :level", { level: options.level });
    if (options.q) {
      qb.andWhere("(d.program ILIKE :q OR d.specialization ILIKE :q)", {
        q: `%${options.q}%`,
      });
    }
    return qb
      .orderBy("d.level", "ASC")
      .addOrderBy("d.program", "ASC")
      .addOrderBy("d.specialization", "ASC")
      .getMany();
  }

  async listInstitutions(options: {
    q?: string;
    state?: string;
    limit?: number;
  } = {}): Promise<ReferenceInstitution[]> {
    const qb = this.institutions.createQueryBuilder("i");
    qb.andWhere("i.active = true");
    if (options.state) qb.andWhere("i.state = :state", { state: options.state });
    if (options.q) qb.andWhere("i.name ILIKE :q", { q: `%${options.q}%` });
    const limit = Math.min(Math.max(Number(options.limit) || 25, 1), 100);
    return qb.orderBy("i.name", "ASC").take(limit).getMany();
  }

  async getInstitution(id: number): Promise<ReferenceInstitution | null> {
    return this.institutions.findOne({ where: { id, active: true } });
  }

  /**
   * A degree is valid only when the exact (level, program, specialization)
   * tuple exists in the active catalogue. Free text is accepted for the
   * institution, never for the degree.
   */
  async findDegree(
    level: string,
    program: string,
    specialization?: string | null,
  ): Promise<ReferenceDegree | null> {
    const normalizedProgram = String(program || "").trim();
    if (!normalizedProgram) return null;
    const qb = this.degrees
      .createQueryBuilder("d")
      .where("d.active = true")
      .andWhere("d.level = :level", { level })
      .andWhere("LOWER(d.program) = LOWER(:program)", { program: normalizedProgram });
    const spec = String(specialization || "").trim();
    if (spec) {
      qb.andWhere("LOWER(d.specialization) = LOWER(:spec)", { spec });
    } else {
      qb.andWhere("d.specialization IS NULL");
    }
    return qb.getOne();
  }

  states(): readonly string[] {
    return INDIAN_STATES;
  }

  datasetInfo() {
    return {
      source: SOURCE,
      states: INDIAN_STATES.length,
    };
  }
}
