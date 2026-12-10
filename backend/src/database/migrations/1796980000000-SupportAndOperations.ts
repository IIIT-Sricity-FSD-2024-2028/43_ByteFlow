import { MigrationInterface, QueryRunner } from 'typeorm';

// Support desk, knowledge base, incidents and the error log.
export class SupportAndOperations1796980000000 implements MigrationInterface {
  async up(q: QueryRunner) {
    await q.query(`CREATE TABLE "support_categories" ("id" SERIAL PRIMARY KEY, "name" varchar(60) NOT NULL UNIQUE, "active" boolean NOT NULL DEFAULT true)`);
    await q.query(`INSERT INTO "support_categories" ("name") VALUES ('Account and sign-in'), ('Subscription and payments'), ('Crop plans and weather'), ('Workers and wages'), ('Grievance or complaint'), ('Technical problem'), ('Other')`);
    await q.query(`CREATE TABLE "support_policies" ("priority" varchar(6) PRIMARY KEY, "first_response_minutes" integer NOT NULL, "resolution_minutes" integer NOT NULL)`);
    // The original FarmOps response and resolution targets.
    await q.query(`INSERT INTO "support_policies" VALUES ('URGENT', 60, 480), ('HIGH', 240, 1440), ('MEDIUM', 480, 4320), ('LOW', 1440, 7200)`);
    await q.query(`CREATE TABLE "support_tickets" ("id" SERIAL PRIMARY KEY, "requester_id" integer NOT NULL REFERENCES "users"("id"), "category_id" integer NOT NULL REFERENCES "support_categories"("id"),
      "subject" varchar(150) NOT NULL, "description" varchar(4000) NOT NULL, "status" varchar(24) NOT NULL DEFAULT 'OPEN' CHECK ("status" IN ('OPEN','IN_PROGRESS','WAITING_FOR_CUSTOMER','RESOLVED','CLOSED')),
      "priority" varchar(6) NOT NULL DEFAULT 'MEDIUM' CHECK ("priority" IN ('LOW','MEDIUM','HIGH','URGENT')), "agent_id" integer REFERENCES "users"("id"),
      "first_response_due" timestamptz NOT NULL, "resolution_due" timestamptz NOT NULL, "first_responded_at" timestamptz, "resolved_at" timestamptz, "closed_at" timestamptz,
      "rating" smallint, "feedback" varchar(1000), "escalated_at" timestamptz, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "support_messages" ("id" SERIAL PRIMARY KEY, "ticket_id" integer NOT NULL REFERENCES "support_tickets"("id"), "author_id" integer NOT NULL REFERENCES "users"("id"),
      "body" varchar(4000) NOT NULL, "internal" boolean NOT NULL DEFAULT false, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "support_events" ("id" SERIAL PRIMARY KEY, "ticket_id" integer NOT NULL REFERENCES "support_tickets"("id"), "actor_id" integer REFERENCES "users"("id"),
      "event" varchar(30) NOT NULL, "detail" varchar(4000), "internal" boolean NOT NULL DEFAULT false, "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "support_articles" ("id" SERIAL PRIMARY KEY, "title" varchar(150) NOT NULL, "body" text NOT NULL, "category_id" integer NOT NULL REFERENCES "support_categories"("id"),
      "status" varchar(10) NOT NULL CHECK ("status" IN ('draft','published')), "updated_by" integer REFERENCES "users"("id"), "updated_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "incidents" ("id" SERIAL PRIMARY KEY, "kind" varchar(12) NOT NULL CHECK ("kind" IN ('operational','security')), "title" varchar(150) NOT NULL, "description" varchar(2000) NOT NULL,
      "severity" varchar(8) NOT NULL, "status" varchar(14) NOT NULL DEFAULT 'open', "farmer_id" integer REFERENCES "users"("id"), "assignee_id" integer REFERENCES "users"("id"),
      "created_by" integer NOT NULL REFERENCES "users"("id"), "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "incident_notes" ("id" SERIAL PRIMARY KEY, "incident_id" integer NOT NULL REFERENCES "incidents"("id"), "author_id" integer NOT NULL REFERENCES "users"("id"),
      "note" varchar(2000) NOT NULL, "status" varchar(14), "created_at" timestamptz NOT NULL DEFAULT now())`);
    await q.query(`CREATE TABLE "app_errors" ("id" SERIAL PRIMARY KEY, "fingerprint" varchar(300) NOT NULL UNIQUE, "method" varchar(8) NOT NULL, "path" varchar(200) NOT NULL, "name" varchar(80) NOT NULL,
      "message" varchar(300) NOT NULL, "count" integer NOT NULL DEFAULT 1, "status" varchar(14) NOT NULL DEFAULT 'new', "note" varchar(1000),
      "first_seen" timestamptz NOT NULL DEFAULT now(), "last_seen" timestamptz NOT NULL DEFAULT now())`);
  }

  async down(q: QueryRunner) {
    for (const t of ['app_errors', 'incident_notes', 'incidents', 'support_articles', 'support_events', 'support_messages', 'support_tickets', 'support_policies', 'support_categories']) await q.query(`DROP TABLE "${t}"`);
  }
}
