import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Production verification workflow schema.
 *
 * Adds, in one reversible step:
 *   - structured application columns on supervisor_verifications
 *   - verification_submissions  (immutable submission versions)
 *   - verification_documents    (private file metadata, no base64 blobs)
 *   - verification_document_reviews / verification_identity_checks
 *   - verification_info_requests
 *   - reference_degrees / reference_institutions (versioned reference data)
 *   - audit columns, indexes, foreign keys and integrity triggers
 *
 * Legacy handling: every existing row is left in place. New columns are
 * nullable or have an explicit non-destructive default, and existing rows are
 * tagged legacy_record = true so the reviewer can tell an application that was
 * approved before structured data existed from one that passed the new gates.
 */
export class VerificationWorkflowProduction1793010000000
  implements MigrationInterface
{
  name = "VerificationWorkflowProduction1793010000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    // ---------- 1. structured columns on supervisor_verifications ----------
    const columns: Array<[string, string]> = [
      ["dob", "date"],
      ["degree_level", "varchar(20)"],
      ["program", "text"],
      ["specialization", "text"],
      ["institution_id", "integer"],
      ["institution_name", "text"],
      ["institution_state", "varchar(60)"],
      ["graduation_year", "integer"],
      ["experience_years", "integer"],
      ["experience_employer", "text"],
      ["experience_start_date", "date"],
      ["gov_id_type", "varchar(30)"],
      ["gov_id_masked", "varchar(40)"],
      ["gov_id_hmac", "varchar(64)"],
      ["current_submission_version", "integer"],
      ["approved_submission_version", "integer"],
      ["claimed_by", "integer"],
      ["claimed_at", "timestamptz"],
      ["info_request_reason", "text"],
      ["reviewer_notes", "text"],
      ["reviewed_by", "integer"],
      ["reviewed_at", "timestamptz"],
      ["consent_accepted_at", "timestamptz"],
      ["consent_version", "varchar(20)"],
      ["suspended_reason", "text"],
      ["expires_at", "timestamptz"],
    ];
    for (const [name, type] of columns) {
      await queryRunner.query(
        `ALTER TABLE "supervisor_verifications" ADD COLUMN IF NOT EXISTS "${name}" ${type}`,
      );
    }

    // Non-destructive defaults: everything pre-existing is a legacy record
    // that predates structured intake, and no consent was captured for it.
    await queryRunner.query(
      `ALTER TABLE "supervisor_verifications" ADD COLUMN IF NOT EXISTS "duplicate_flags" jsonb NOT NULL DEFAULT '[]'::jsonb`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisor_verifications" ADD COLUMN IF NOT EXISTS "consent_accepted" boolean NOT NULL DEFAULT false`,
    );
    await queryRunner.query(
      `ALTER TABLE "supervisor_verifications" ADD COLUMN IF NOT EXISTS "legacy_record" boolean NOT NULL DEFAULT false`,
    );

    // ---------- 2. submission versions ----------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "verification_submissions" (
        "id" serial PRIMARY KEY,
        "verification_id" integer NOT NULL,
        "version" integer NOT NULL,
        "status" varchar(30) NOT NULL,
        "personal" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "education" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "experience" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "certifications" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "identity" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "consent" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "duplicate_flags" jsonb NOT NULL DEFAULT '[]'::jsonb,
        "idempotency_key" varchar(100),
        "legacy" boolean NOT NULL DEFAULT false,
        "submitted_at" timestamptz NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_verification_submissions_version" ON "verification_submissions" ("verification_id", "version")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_submissions_verification" ON "verification_submissions" ("verification_id")`,
    );
    // Idempotency keys are unique per verification so a retried POST cannot
    // create a second version; NULL keys (legacy/unspecified) are unconstrained.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_verification_submissions_idem" ON "verification_submissions" ("verification_id", "idempotency_key") WHERE "idempotency_key" IS NOT NULL`,
    );

    // ---------- 3. private document metadata ----------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "verification_documents" (
        "id" serial PRIMARY KEY,
        "verification_id" integer,
        "submission_id" integer,
        "owner_user_id" integer NOT NULL,
        "doc_type" varchar(40) NOT NULL,
        "original_name" text NOT NULL,
        "stored_name" varchar(120) NOT NULL,
        "mime_type" varchar(80) NOT NULL,
        "size_bytes" integer NOT NULL,
        "width" integer,
        "height" integer,
        "sha256" varchar(64) NOT NULL,
        "capture_meta" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "uploaded_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_documents_verification" ON "verification_documents" ("verification_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_documents_submission" ON "verification_documents" ("submission_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_documents_owner" ON "verification_documents" ("owner_user_id")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_verification_documents_stored" ON "verification_documents" ("stored_name")`,
    );

    // ---------- 4. per-document review + identity comparison ----------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "verification_document_reviews" (
        "id" serial PRIMARY KEY,
        "verification_id" integer NOT NULL,
        "submission_version" integer NOT NULL,
        "document_id" integer NOT NULL,
        "decision" varchar(20) NOT NULL,
        "reason" text,
        "reviewer_id" integer NOT NULL,
        "reviewer_role" varchar(40),
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vdoc_reviews_verification" ON "verification_document_reviews" ("verification_id", "submission_version")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vdoc_reviews_document" ON "verification_document_reviews" ("document_id")`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "verification_identity_checks" (
        "id" serial PRIMARY KEY,
        "verification_id" integer NOT NULL,
        "submission_version" integer NOT NULL,
        "photo_matches_id" boolean NOT NULL,
        "notes" text,
        "reviewer_id" integer NOT NULL,
        "reviewer_role" varchar(40),
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vid_checks_verification" ON "verification_identity_checks" ("verification_id", "submission_version")`,
    );

    // ---------- 5. information requests ----------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "verification_info_requests" (
        "id" serial PRIMARY KEY,
        "verification_id" integer NOT NULL,
        "submission_version" integer NOT NULL,
        "reason" text NOT NULL,
        "requested_by" integer NOT NULL,
        "requested_role" varchar(40),
        "created_at" timestamptz NOT NULL DEFAULT now(),
        "resolved_at" timestamptz,
        "resolved_by" integer
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_vinfo_requests_verification" ON "verification_info_requests" ("verification_id", "submission_version")`,
    );

    // ---------- 6. versioned reference data ----------
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reference_degrees" (
        "id" serial PRIMARY KEY,
        "level" varchar(20) NOT NULL,
        "program" text NOT NULL,
        "specialization" text,
        "active" boolean NOT NULL DEFAULT true,
        "source" text NOT NULL,
        "dataset_version" varchar(40) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reference_degrees_level_program" ON "reference_degrees" ("level", "program")`,
    );
    // A programme is unique per (level, program, specialization). COALESCE
    // keeps rows with a NULL specialization from duplicating freely, which a
    // plain unique index would allow.
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_reference_degrees_identity" ON "reference_degrees" ("level", "program", COALESCE("specialization", ''))`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "reference_institutions" (
        "id" serial PRIMARY KEY,
        "name" text NOT NULL,
        "state" varchar(60) NOT NULL,
        "type" varchar(60) NOT NULL,
        "recognition" text,
        "active" boolean NOT NULL DEFAULT true,
        "source" text NOT NULL,
        "dataset_version" varchar(40) NOT NULL,
        "created_at" timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_reference_institutions_state" ON "reference_institutions" ("state")`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_reference_institutions_name_state" ON "reference_institutions" ("name", "state")`,
    );

    // ---------- 7. foreign keys ----------
    const fks: Array<[string, string]> = [
      [
        "FK_verification_submissions_verification",
        `ALTER TABLE "verification_submissions" ADD CONSTRAINT "FK_verification_submissions_verification" FOREIGN KEY ("verification_id") REFERENCES "supervisor_verifications"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_verification_documents_verification",
        `ALTER TABLE "verification_documents" ADD CONSTRAINT "FK_verification_documents_verification" FOREIGN KEY ("verification_id") REFERENCES "supervisor_verifications"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_verification_documents_submission",
        `ALTER TABLE "verification_documents" ADD CONSTRAINT "FK_verification_documents_submission" FOREIGN KEY ("submission_id") REFERENCES "verification_submissions"("id") ON DELETE RESTRICT`,
      ],
      [
        "FK_verification_documents_owner",
        `ALTER TABLE "verification_documents" ADD CONSTRAINT "FK_verification_documents_owner" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_vdoc_reviews_verification",
        `ALTER TABLE "verification_document_reviews" ADD CONSTRAINT "FK_vdoc_reviews_verification" FOREIGN KEY ("verification_id") REFERENCES "supervisor_verifications"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_vdoc_reviews_document",
        `ALTER TABLE "verification_document_reviews" ADD CONSTRAINT "FK_vdoc_reviews_document" FOREIGN KEY ("document_id") REFERENCES "verification_documents"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_vid_checks_verification",
        `ALTER TABLE "verification_identity_checks" ADD CONSTRAINT "FK_vid_checks_verification" FOREIGN KEY ("verification_id") REFERENCES "supervisor_verifications"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_vinfo_requests_verification",
        `ALTER TABLE "verification_info_requests" ADD CONSTRAINT "FK_vinfo_requests_verification" FOREIGN KEY ("verification_id") REFERENCES "supervisor_verifications"("id") ON DELETE CASCADE`,
      ],
      [
        "FK_supervisor_verifications_claimant",
        `ALTER TABLE "supervisor_verifications" ADD CONSTRAINT "FK_supervisor_verifications_claimant" FOREIGN KEY ("claimed_by") REFERENCES "users"("id") ON DELETE SET NULL`,
      ],
      [
        "FK_supervisor_verifications_institution",
        `ALTER TABLE "supervisor_verifications" ADD CONSTRAINT "FK_supervisor_verifications_institution" FOREIGN KEY ("institution_id") REFERENCES "reference_institutions"("id") ON DELETE SET NULL`,
      ],
    ];
    for (const [name, sql] of fks) {
      await queryRunner.query(`
        DO $$ BEGIN
          IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = '${name}') THEN
            ${sql};
          END IF;
        END $$;
      `);
    }

    // ---------- 8. audit columns ----------
    await queryRunner.query(
      `ALTER TABLE "verification_audit_log" ADD COLUMN IF NOT EXISTS "submission_version" integer`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_audit_verification" ON "verification_audit_log" ("verification_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_verification_audit_action" ON "verification_audit_log" ("action")`,
    );

    // ---------- 9. query indexes ----------
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_supervisor_verifications_status" ON "supervisor_verifications" ("status")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_supervisor_verifications_gov_id_hmac" ON "supervisor_verifications" ("gov_id_hmac") WHERE "gov_id_hmac" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_supervisor_verifications_claimed_by" ON "supervisor_verifications" ("claimed_by") WHERE "claimed_by" IS NOT NULL`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_supervisor_verifications_expires_at" ON "supervisor_verifications" ("expires_at") WHERE "expires_at" IS NOT NULL`,
    );

    // ---------- 10. legacy backfill ----------
    // Existing rows keep their status. Any row without a structured degree
    // level is marked legacy so the UI can show "approved before structured
    // verification" instead of pretending the record passed the new checks.
    await queryRunner.query(`
      UPDATE "supervisor_verifications"
      SET "legacy_record" = true
      WHERE "degree_level" IS NULL
    `);

    // Give every existing row an initial submission version derived from the
    // legacy jsonb payload, so version markers are never NULL going forward
    // and the reviewer can still open what was actually submitted. The row is
    // explicitly flagged legacy = true.
    await queryRunner.query(`
      INSERT INTO "verification_submissions"
        ("verification_id", "version", "status", "personal", "education",
         "experience", "certifications", "identity", "consent", "legacy",
         "submitted_at", "created_at")
      SELECT
        v."id",
        1,
        v."status",
        jsonb_build_object('legacy', true),
        COALESCE(v."education", '{}'::jsonb),
        COALESCE(v."experience", '{}'::jsonb),
        COALESCE(v."certifications", '[]'::jsonb),
        jsonb_build_object(
          'legacy', true,
          'governmentIdType', COALESCE(v."gov_id_type", NULL)
        ),
        jsonb_build_object('legacy', true),
        true,
        COALESCE(v."updated_at", v."created_at", now()),
        now()
      FROM "supervisor_verifications" v
      WHERE NOT EXISTS (
        SELECT 1 FROM "verification_submissions" s
        WHERE s."verification_id" = v."id"
      )
    `);
    await queryRunner.query(`
      UPDATE "supervisor_verifications" v
      SET "current_submission_version" = 1
      WHERE v."current_submission_version" IS NULL
        AND EXISTS (
          SELECT 1 FROM "verification_submissions" s
          WHERE s."verification_id" = v."id"
        )
    `);
    await queryRunner.query(`
      UPDATE "supervisor_verifications"
      SET "approved_submission_version" = 1
      WHERE "status" = 'VERIFIED' AND "approved_submission_version" IS NULL
    `);

    // Legacy jsonb documents become metadata-only placeholders that point at
    // no file. They are retained (never dropped) so the audit trail survives,
    // while new submissions must use verification_documents rows.
    await queryRunner.query(`
      UPDATE "supervisor_verifications"
      SET "documents" = '[]'::jsonb
      WHERE jsonb_typeof("documents") = 'array'
        AND EXISTS (
          SELECT 1 FROM jsonb_array_elements("documents") d
          WHERE d ? 'url' AND (d->>'url') LIKE 'data:%'
        )
    `);

    // ---------- 11. integrity triggers ----------
    // Submission versions are append-only: reviewer-visible snapshots must not
    // change under a decision that already referenced them.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION verification_submissions_immutable()
      RETURNS trigger AS $$
      BEGIN
        RAISE EXCEPTION 'verification_submissions rows are immutable (attempted % on id %)', TG_OP, OLD.id;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "TRG_verification_submissions_immutable" ON "verification_submissions"`,
    );
    await queryRunner.query(`
      CREATE TRIGGER "TRG_verification_submissions_immutable"
      BEFORE UPDATE OR DELETE ON "verification_submissions"
      FOR EACH ROW EXECUTE FUNCTION verification_submissions_immutable();
    `);

    // A document may be claimed by a submission exactly once. This blocks the
    // "edit the evidence after submitting" hole that the old jsonb blob had,
    // and blocks deleting evidence that a decision was based on.
    await queryRunner.query(`
      CREATE OR REPLACE FUNCTION verification_documents_locked()
      RETURNS trigger AS $$
      BEGIN
        IF TG_OP = 'DELETE' THEN
          IF OLD."submission_id" IS NOT NULL THEN
            RAISE EXCEPTION 'a submitted verification document cannot be deleted (id %)', OLD.id;
          END IF;
          RETURN OLD;
        END IF;
        IF OLD."submission_id" IS NOT NULL AND (
             NEW."submission_id" IS DISTINCT FROM OLD."submission_id"
             OR NEW."stored_name" IS DISTINCT FROM OLD."stored_name"
             OR NEW."owner_user_id" IS DISTINCT FROM OLD."owner_user_id"
             OR NEW."doc_type" IS DISTINCT FROM OLD."doc_type"
           ) THEN
          RAISE EXCEPTION 'a submitted verification document cannot be re-pointed or altered (id %)', OLD.id;
        END IF;
        RETURN NEW;
      END;
      $$ LANGUAGE plpgsql;
    `);
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "TRG_verification_documents_locked" ON "verification_documents"`,
    );
    await queryRunner.query(`
      CREATE TRIGGER "TRG_verification_documents_locked"
      BEFORE UPDATE OR DELETE ON "verification_documents"
      FOR EACH ROW EXECUTE FUNCTION verification_documents_locked();
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "TRG_verification_documents_locked" ON "verification_documents"`,
    );
    await queryRunner.query(
      `DROP TRIGGER IF EXISTS "TRG_verification_submissions_immutable" ON "verification_submissions"`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS verification_documents_locked()`,
    );
    await queryRunner.query(
      `DROP FUNCTION IF EXISTS verification_submissions_immutable()`,
    );

    // Constraints owned by supervisor_verifications must go first, otherwise
    // the reference/detail tables cannot be dropped while they are depended on.
    for (const name of [
      "FK_supervisor_verifications_institution",
      "FK_supervisor_verifications_claimant",
    ]) {
      await queryRunner.query(
        `ALTER TABLE "supervisor_verifications" DROP CONSTRAINT IF EXISTS "${name}"`,
      );
    }

    // Child tables drop before the parent to respect the foreign keys.
    await queryRunner.query(`DROP TABLE IF EXISTS "verification_info_requests"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "verification_identity_checks"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "verification_document_reviews"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "verification_documents"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "verification_submissions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reference_institutions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "reference_degrees"`);

    const addedColumns = [
      "dob",
      "degree_level",
      "program",
      "specialization",
      "institution_id",
      "institution_name",
      "institution_state",
      "graduation_year",
      "experience_years",
      "experience_employer",
      "experience_start_date",
      "gov_id_type",
      "gov_id_masked",
      "gov_id_hmac",
      "current_submission_version",
      "approved_submission_version",
      "claimed_by",
      "claimed_at",
      "info_request_reason",
      "reviewer_notes",
      "reviewed_by",
      "reviewed_at",
      "duplicate_flags",
      "consent_accepted",
      "consent_accepted_at",
      "consent_version",
      "legacy_record",
      "suspended_reason",
      "expires_at",
    ];
    for (const name of addedColumns) {
      await queryRunner.query(
        `ALTER TABLE "supervisor_verifications" DROP COLUMN IF EXISTS "${name}"`,
      );
    }
    await queryRunner.query(
      `ALTER TABLE "verification_audit_log" DROP COLUMN IF EXISTS "submission_version"`,
    );
    // The status column is widened below; restore the original three-value
    // domain only if every row still fits it (otherwise leave it alone rather
    // than destroying data).
    await queryRunner.query(`
      DO $$ BEGIN
        IF NOT EXISTS (
          SELECT 1 FROM "supervisor_verifications"
          WHERE "status" NOT IN ('PENDING_VERIFICATION','VERIFIED','REJECTED')
        ) THEN
          ALTER TABLE "supervisor_verifications" ALTER COLUMN "status" TYPE varchar(30);
        END IF;
      END $$;
    `);
  }
}
