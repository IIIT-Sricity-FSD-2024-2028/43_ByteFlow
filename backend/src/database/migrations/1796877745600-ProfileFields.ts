import { MigrationInterface, QueryRunner } from "typeorm";

export class ProfileFields1796877745600 implements MigrationInterface {
    name = 'ProfileFields1796877745600'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "farmer_profiles" DROP COLUMN "soil_colour"`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" ADD "farming_experience" smallint`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" ADD "farming_method" character varying(60)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "farmer_profiles" DROP COLUMN "farming_method"`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" DROP COLUMN "farming_experience"`);
        await queryRunner.query(`ALTER TABLE "farmer_profiles" ADD "soil_colour" character varying(60)`);
    }

}
