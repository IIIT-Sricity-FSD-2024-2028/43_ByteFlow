import { MigrationInterface, QueryRunner } from 'typeorm';

// Permissions behind the staff portal. The Super Admin holds all of them.
const GRANTS: Record<string, string[]> = {
  'users:view': ['OperationsAdmin', 'CustomerCareAgent'],
  'users:contact': ['CustomerCareAgent'],
  'users:manage': [],
  'audit:view': [],
  'subscriptions:view': ['OperationsAdmin'],
  'transactions:view': [],
  'operations:view': ['OperationsAdmin'],
  'system:view': ['TechnicalAdmin'],
  'support:view': ['CustomerCareAgent'],
};

export class StaffPortal1796900000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    for (const [code, roles] of Object.entries(GRANTS)) {
      await queryRunner.query(`INSERT INTO "permissions" ("code") VALUES ($1)`, [code]);
      for (const role of ['Superuser', ...roles]) {
        await queryRunner.query(`INSERT INTO "role_permissions" ("role","permission") VALUES ($1, $2)`, [role, code]);
      }
    }
  }

  async down(queryRunner: QueryRunner) {
    await queryRunner.query(`DELETE FROM "permissions" WHERE "code" = ANY($1)`, [Object.keys(GRANTS)]);
  }
}
