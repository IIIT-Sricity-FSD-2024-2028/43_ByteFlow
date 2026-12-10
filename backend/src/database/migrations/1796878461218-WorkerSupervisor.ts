import { MigrationInterface, QueryRunner } from "typeorm";

export class WorkerSupervisor1796878461218 implements MigrationInterface {
    name = 'WorkerSupervisor1796878461218'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "worker_profiles" ("user_id" integer NOT NULL, "preferred_language" character varying(20) NOT NULL, "skills" text array, "experience_years" smallint, "availability" character varying(20), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7c611bb4a08be1f32a858acc11e" PRIMARY KEY ("user_id"))`);
        await queryRunner.query(`CREATE TABLE "worker_locations" ("latitude" numeric(10,7) NOT NULL, "longitude" numeric(10,7) NOT NULL, "source" character varying(10) NOT NULL, "address_line" character varying(300), "village_town" character varying(120) NOT NULL, "district" character varying(120) NOT NULL, "state" character varying(60) NOT NULL, "pin_code" character varying(6) NOT NULL, "confirmed_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "worker_id" integer NOT NULL, CONSTRAINT "PK_95c9f565df04c36e6f46d6e8682" PRIMARY KEY ("worker_id"))`);
        await queryRunner.query(`CREATE TABLE "supervisor_applications" ("id" SERIAL NOT NULL, "user_id" integer NOT NULL, "status" character varying(30) NOT NULL, "draft" jsonb NOT NULL DEFAULT '{}', "id_fingerprint" character varying(64), "current_version" integer NOT NULL DEFAULT '0', "claimed_by" integer, "claimed_at" TIMESTAMP WITH TIME ZONE, "reviewer_notes" character varying(2000), "decision_reason" character varying(2000), "reviewed_at" TIMESTAMP WITH TIME ZONE, "submitted_at" TIMESTAMP WITH TIME ZONE, "expires_at" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_cba4b64ec3eb248b35e9585e4da" UNIQUE ("user_id"), CONSTRAINT "REL_cba4b64ec3eb248b35e9585e4d" UNIQUE ("user_id"), CONSTRAINT "PK_e089c1c7bfe149112a79b3bbaa4" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "supervisor_documents" ("id" SERIAL NOT NULL, "application_id" integer NOT NULL, "doc_type" character varying(30) NOT NULL, "original_name" character varying(120) NOT NULL, "stored_name" character varying(60) NOT NULL, "mime" character varying(40) NOT NULL, "size" integer NOT NULL, "sha256" character varying(64) NOT NULL, "capture_source" character varying(20) NOT NULL, "superseded" boolean NOT NULL DEFAULT false, "uploaded_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_cd8a67dfcb8fc383f8494cb004f" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "supervisor_submissions" ("id" SERIAL NOT NULL, "application_id" integer NOT NULL, "version" integer NOT NULL, "data" jsonb NOT NULL, "document_ids" integer array NOT NULL, "reviews" jsonb NOT NULL DEFAULT '{}', "identity_check" jsonb, "submitted_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_e01db5484561dc3661beb4497ba" UNIQUE ("application_id", "version"), CONSTRAINT "PK_33d39802aea25a0736e126a8c33" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "supervisor_events" ("id" SERIAL NOT NULL, "application_id" integer NOT NULL, "version" integer NOT NULL, "action" character varying(30) NOT NULL, "actor_id" integer NOT NULL, "actor_name" character varying(100) NOT NULL, "detail" character varying(2000), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_5ff161826cf83b38a8cccc632b8" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "supervisor_workplaces" ("latitude" numeric(10,7) NOT NULL, "longitude" numeric(10,7) NOT NULL, "source" character varying(10) NOT NULL, "address_line" character varying(300), "village_town" character varying(120) NOT NULL, "district" character varying(120) NOT NULL, "state" character varying(60) NOT NULL, "pin_code" character varying(6) NOT NULL, "confirmed_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "supervisor_id" integer NOT NULL, CONSTRAINT "PK_e8820c83e2c4cd08b8b3e5d87fe" PRIMARY KEY ("supervisor_id"))`);
        await queryRunner.query(`ALTER TABLE "users" ADD "profile_completed" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "users" ADD "verified_until" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "worker_profiles" ADD CONSTRAINT "FK_7c611bb4a08be1f32a858acc11e" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "worker_locations" ADD CONSTRAINT "FK_95c9f565df04c36e6f46d6e8682" FOREIGN KEY ("worker_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "supervisor_applications" ADD CONSTRAINT "FK_cba4b64ec3eb248b35e9585e4da" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "supervisor_documents" ADD CONSTRAINT "FK_53686e9a7319c4d2f7af17a690e" FOREIGN KEY ("application_id") REFERENCES "supervisor_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "supervisor_submissions" ADD CONSTRAINT "FK_8d11cfa15847005f0cd2244978c" FOREIGN KEY ("application_id") REFERENCES "supervisor_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "supervisor_events" ADD CONSTRAINT "FK_39e9da4a6ceadd089f2d1b95259" FOREIGN KEY ("application_id") REFERENCES "supervisor_applications"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "supervisor_workplaces" ADD CONSTRAINT "FK_e8820c83e2c4cd08b8b3e5d87fe" FOREIGN KEY ("supervisor_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`INSERT INTO "permissions" ("code") VALUES ('verification:view'),('verification:review')`);
        await queryRunner.query(`INSERT INTO "role_permissions" ("role","permission") SELECT r, p FROM (VALUES ('SupervisorVerificationAdmin'),('Superuser')) AS roles(r), (VALUES ('verification:view'),('verification:review')) AS perms(p)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DELETE FROM "permissions" WHERE "code" IN ('verification:view','verification:review')`);
        await queryRunner.query(`ALTER TABLE "supervisor_workplaces" DROP CONSTRAINT "FK_e8820c83e2c4cd08b8b3e5d87fe"`);
        await queryRunner.query(`ALTER TABLE "supervisor_events" DROP CONSTRAINT "FK_39e9da4a6ceadd089f2d1b95259"`);
        await queryRunner.query(`ALTER TABLE "supervisor_submissions" DROP CONSTRAINT "FK_8d11cfa15847005f0cd2244978c"`);
        await queryRunner.query(`ALTER TABLE "supervisor_documents" DROP CONSTRAINT "FK_53686e9a7319c4d2f7af17a690e"`);
        await queryRunner.query(`ALTER TABLE "supervisor_applications" DROP CONSTRAINT "FK_cba4b64ec3eb248b35e9585e4da"`);
        await queryRunner.query(`ALTER TABLE "worker_locations" DROP CONSTRAINT "FK_95c9f565df04c36e6f46d6e8682"`);
        await queryRunner.query(`ALTER TABLE "worker_profiles" DROP CONSTRAINT "FK_7c611bb4a08be1f32a858acc11e"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "verified_until"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "profile_completed"`);
        await queryRunner.query(`DROP TABLE "supervisor_workplaces"`);
        await queryRunner.query(`DROP TABLE "supervisor_events"`);
        await queryRunner.query(`DROP TABLE "supervisor_submissions"`);
        await queryRunner.query(`DROP TABLE "supervisor_documents"`);
        await queryRunner.query(`DROP TABLE "supervisor_applications"`);
        await queryRunner.query(`DROP TABLE "worker_locations"`);
        await queryRunner.query(`DROP TABLE "worker_profiles"`);
    }

}
