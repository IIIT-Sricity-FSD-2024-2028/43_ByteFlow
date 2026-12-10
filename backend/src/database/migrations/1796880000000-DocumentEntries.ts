import { MigrationInterface, QueryRunner } from 'typeorm';

// Ties each certificate to its certification entry and each ID document to its ID type.
export class DocumentEntries1796880000000 implements MigrationInterface {
  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "supervisor_documents" ADD "entry_key" character varying(36)`);
    await queryRunner.query(`UPDATE "supervisor_documents" SET "doc_type" = 'CERTIFICATE', "entry_key" = 'cca' WHERE "doc_type" = 'CCA_CERTIFICATE'`);
    await queryRunner.query(`UPDATE "supervisor_documents" d SET "entry_key" = a."draft"->'identity'->>'governmentIdType'
      FROM "supervisor_applications" a WHERE a."id" = d."application_id" AND d."doc_type" = 'GOVERNMENT_ID'`);
    for (const [table, column] of [['supervisor_applications', 'draft'], ['supervisor_submissions', 'data']]) {
      await queryRunner.query(`UPDATE "${table}" SET "${column}" = jsonb_set("${column}", '{certifications}', (
        SELECT jsonb_agg(c || jsonb_build_object('id', CASE WHEN c->>'type' = 'CCA' THEN 'cca' ELSE 'cert-' || n END) ORDER BY n)
        FROM jsonb_array_elements("${column}"->'certifications') WITH ORDINALITY AS e(c, n)
      )) WHERE jsonb_array_length(COALESCE("${column}"->'certifications', '[]')) > 0`);
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`UPDATE "supervisor_documents" SET "doc_type" = 'CCA_CERTIFICATE' WHERE "doc_type" = 'CERTIFICATE' AND "entry_key" = 'cca'`);
    await queryRunner.query(`ALTER TABLE "supervisor_documents" DROP COLUMN "entry_key"`);
  }
}
