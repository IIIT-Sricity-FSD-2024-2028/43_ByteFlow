import { MigrationInterface, QueryRunner } from "typeorm";

export class FarmerOnboarding1796854181616 implements MigrationInterface {
    name = 'FarmerOnboarding1796854181616'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "farmer_profiles" ("user_id" integer NOT NULL, "preferred_language" character varying(20) NOT NULL, "farm_name" character varying(100), "farm_area" numeric(10,2), "farm_area_unit" character varying(10), "ownership" character varying(30), "soil_type" character varying(20), "irrigation_source" character varying(30), "soil_colour" character varying(60), "past_crops" character varying(200), "farming_spend" character varying(100), "land_problem" character varying(500), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_77f5f5145225ffcaa3583fb0ee1" PRIMARY KEY ("user_id"))`);
        await queryRunner.query(`CREATE TABLE "farm_locations" ("farmer_id" integer NOT NULL, "latitude" numeric(10,7) NOT NULL, "longitude" numeric(10,7) NOT NULL, "source" character varying(10) NOT NULL, "address_line" character varying(300), "village_town" character varying(120) NOT NULL, "district" character varying(120) NOT NULL, "state" character varying(60) NOT NULL, "pin_code" character varying(6) NOT NULL, "confirmed_at" TIMESTAMP WITH TIME ZONE NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_014cbebc896eb2f04d31495f5a3" PRIMARY KEY ("farmer_id"))`);
        await queryRunner.query(`ALTER TABLE "users" ADD "farm_access_unlocked" boolean NOT NULL DEFAULT false`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" ADD CONSTRAINT "FK_77f5f5145225ffcaa3583fb0ee1" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "farm_locations" ADD CONSTRAINT "FK_014cbebc896eb2f04d31495f5a3" FOREIGN KEY ("farmer_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`);
        // No location records exist yet, so no earlier "completed" flag can be genuine.
        await queryRunner.query(`UPDATE "users" SET "farmer_profile_completed" = false WHERE "role" = 'Farmer'`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "farm_locations" DROP CONSTRAINT "FK_014cbebc896eb2f04d31495f5a3"`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" DROP CONSTRAINT "FK_77f5f5145225ffcaa3583fb0ee1"`);
        await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "farm_access_unlocked"`);
        await queryRunner.query(`DROP TABLE "farm_locations"`);
        await queryRunner.query(`DROP TABLE "farmer_profiles"`);
    }

}
