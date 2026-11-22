import { MigrationInterface, QueryRunner } from "typeorm";

/** Weather warnings move from watch / severe / extreme to low / medium / high. */
export class WeatherWarningPriorities1792950000000 implements MigrationInterface {
  name = "WeatherWarningPriorities1792950000000";

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "weather_warnings"
         SET "severity" = CASE WHEN "severity" = 'watch' THEN 'medium' ELSE 'high' END
       WHERE "severity" IN ('watch', 'severe', 'extreme')
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "weather_warnings"
         SET "severity" = CASE WHEN "severity" = 'high' THEN 'severe' ELSE 'watch' END
       WHERE "severity" IN ('low', 'medium', 'high')
    `);
  }
}
