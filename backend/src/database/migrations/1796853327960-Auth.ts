import { MigrationInterface, QueryRunner } from "typeorm";

export class Auth1796853327960 implements MigrationInterface {
    name = 'Auth1796853327960'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "roles" ("name" character varying(40) NOT NULL, "label" character varying(60) NOT NULL, CONSTRAINT "PK_648e3f5447f725579d7d4ffdfb7" PRIMARY KEY ("name"))`);
        await queryRunner.query(`CREATE TABLE "permissions" ("code" character varying(80) NOT NULL, CONSTRAINT "PK_8dad765629e83229da6feda1c1d" PRIMARY KEY ("code"))`);
        await queryRunner.query(`CREATE TABLE "role_permissions" ("role" character varying(40) NOT NULL, "permission" character varying(80) NOT NULL, CONSTRAINT "PK_9c116ac03805ca80baf3e8d2319" PRIMARY KEY ("role", "permission"))`);
        await queryRunner.query(`CREATE TABLE "user_permissions" ("user_id" integer NOT NULL, "permission" character varying(80) NOT NULL, "granted" boolean NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_cd68dee04a4612c22eb68209269" PRIMARY KEY ("user_id", "permission"))`);
        await queryRunner.query(`CREATE TABLE "users" ("id" SERIAL NOT NULL, "name" character varying(100) NOT NULL, "email" character varying(254) NOT NULL, "phone" character varying(15), "password_hash" character varying(100) NOT NULL, "role" character varying(40) NOT NULL, "status" character varying(40) NOT NULL DEFAULT 'active', "farmer_profile_completed" boolean NOT NULL DEFAULT false, "created_by" integer, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE TABLE "sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "user_agent" character varying(255) NOT NULL DEFAULT '', CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_085d540d9f418cfbdc7bd55bb1" ON "sessions" ("user_id") `);
        await queryRunner.query(`ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_5d5086bd299f773d403574cf1c8" FOREIGN KEY ("role") REFERENCES "roles"("name") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "role_permissions" ADD CONSTRAINT "FK_0ab5175ebb91e7a07f850acf42e" FOREIGN KEY ("permission") REFERENCES "permissions"("code") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_permissions" ADD CONSTRAINT "FK_3495bd31f1862d02931e8e8d2e8" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "user_permissions" ADD CONSTRAINT "FK_79db14d906a31d97687f5ae1635" FOREIGN KEY ("permission") REFERENCES "permissions"("code") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "users" ADD CONSTRAINT "FK_ace513fa30d485cfd25c11a9e4a" FOREIGN KEY ("role") REFERENCES "roles"("name") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "sessions" ADD CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);

        // Reference data: the eight roles. Super Admin holds every permission.
        await queryRunner.query(`INSERT INTO "roles" ("name","label") VALUES
            ('Farmer','Farmer'),('Worker','Worker'),('Supervisor','Supervisor'),
            ('SupervisorVerificationAdmin','Verification Admin'),('OperationsAdmin','Operations Admin'),
            ('TechnicalAdmin','Technical Admin'),('CustomerCareAgent','Customer Support Agent'),('Superuser','Super Admin')`);
        await queryRunner.query(`INSERT INTO "permissions" ("code") VALUES ('staff:create'),('permissions:view'),('permissions:manage')`);
        await queryRunner.query(`INSERT INTO "role_permissions" ("role","permission") SELECT 'Superuser', "code" FROM "permissions"`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "sessions" DROP CONSTRAINT "FK_085d540d9f418cfbdc7bd55bb19"`);
        await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_ace513fa30d485cfd25c11a9e4a"`);
        await queryRunner.query(`ALTER TABLE "user_permissions" DROP CONSTRAINT "FK_79db14d906a31d97687f5ae1635"`);
        await queryRunner.query(`ALTER TABLE "user_permissions" DROP CONSTRAINT "FK_3495bd31f1862d02931e8e8d2e8"`);
        await queryRunner.query(`ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_0ab5175ebb91e7a07f850acf42e"`);
        await queryRunner.query(`ALTER TABLE "role_permissions" DROP CONSTRAINT "FK_5d5086bd299f773d403574cf1c8"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_085d540d9f418cfbdc7bd55bb1"`);
        await queryRunner.query(`DROP TABLE "sessions"`);
        await queryRunner.query(`DROP TABLE "users"`);
        await queryRunner.query(`DROP TABLE "user_permissions"`);
        await queryRunner.query(`DROP TABLE "role_permissions"`);
        await queryRunner.query(`DROP TABLE "permissions"`);
        await queryRunner.query(`DROP TABLE "roles"`);
    }

}
