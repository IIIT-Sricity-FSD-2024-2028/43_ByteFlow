import { MigrationInterface, QueryRunner } from 'typeorm';

export class Messages1796960000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE "messages" ("id" SERIAL PRIMARY KEY, "sender_id" integer NOT NULL REFERENCES "users"("id"),
      "recipient_id" integer NOT NULL REFERENCES "users"("id"), "body" varchar(2000) NOT NULL, "read_at" timestamptz,
      "created_at" timestamptz NOT NULL DEFAULT now(), CHECK ("sender_id" <> "recipient_id"))`);
    await q.query(`CREATE INDEX "message_recipient" ON "messages" ("recipient_id", "id")`);
    await q.query(`CREATE INDEX "message_sender" ON "messages" ("sender_id", "recipient_id", "id")`);
  }

  async down(q: QueryRunner) {
    await q.query(`DROP TABLE "messages"`);
  }
}
