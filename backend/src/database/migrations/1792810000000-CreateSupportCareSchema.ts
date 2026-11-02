import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Customer Care & Support surface.
 *
 * Idempotent-safe by design: every object is created with IF NOT EXISTS (and
 * constraints are only declared inside CREATE TABLE), so a partially applied
 * run can be re-run without wedging boot. Seed rows use ON CONFLICT DO NOTHING.
 */
export class CreateSupportCareSchema1792810000000 implements MigrationInterface {
  name = "CreateSupportCareSchema1792810000000";

  public async up(queryRunner: QueryRunner): Promise<void> {
    // The users table only accepts the legacy role list. Widen it for the new
    // CustomerCareAgent role (kept in the same migration so a fresh DB is
    // complete after `db:migrate`). Drop+add is idempotent.
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_chk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_role_chk" CHECK ("role" IN ('Superuser','TechnicalAdmin','SupervisorVerificationAdmin','OperationsAdmin','Supervisor','Farmer','Worker','Admin','Admin1','Admin2','Admin3','MasterAdmin','CustomerCareAgent'))`,
    );

    await queryRunner.query(
      `CREATE SEQUENCE IF NOT EXISTS support_ticket_number_seq START 1`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_categories (
        id serial PRIMARY KEY,
        name varchar(120) NOT NULL UNIQUE,
        description text,
        is_active boolean NOT NULL DEFAULT true,
        display_order integer NOT NULL DEFAULT 0,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_tickets (
        id serial PRIMARY KEY,
        ticket_number varchar(32) NOT NULL UNIQUE,
        customer_user_id integer NOT NULL REFERENCES users(id),
        customer_role varchar(40) NOT NULL,
        subject varchar(200) NOT NULL,
        description text NOT NULL,
        category_id integer NOT NULL REFERENCES support_categories(id),
        priority varchar(10) NOT NULL,
        status varchar(24) NOT NULL,
        assigned_agent_id integer NULL REFERENCES users(id),
        first_response_at timestamptz,
        resolved_at timestamptz,
        closed_at timestamptz,
        first_response_due_at timestamptz,
        sla_due_at timestamptz,
        first_response_breached boolean NOT NULL DEFAULT false,
        resolution_breached boolean NOT NULL DEFAULT false,
        escalated_at timestamptz,
        reopen_count integer NOT NULL DEFAULT 0,
        last_customer_message_at timestamptz,
        last_agent_message_at timestamptz,
        last_activity_at timestamptz NOT NULL DEFAULT now(),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT support_tickets_priority_chk
          CHECK (priority IN ('LOW','MEDIUM','HIGH','URGENT')),
        CONSTRAINT support_tickets_status_chk
          CHECK (status IN ('OPEN','IN_PROGRESS','WAITING_FOR_CUSTOMER','RESOLVED','CLOSED')),
        CONSTRAINT support_tickets_closed_at_chk
          CHECK ((status <> 'CLOSED') OR closed_at IS NOT NULL)
      )
    `);

    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_customer_status ON support_tickets (customer_user_id, status)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_agent_status ON support_tickets (assigned_agent_id, status)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_status_priority_created ON support_tickets (status, priority, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_category ON support_tickets (category_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_sla_due_open ON support_tickets (sla_due_at) WHERE status NOT IN ('RESOLVED','CLOSED')`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_number ON support_tickets (ticket_number)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_tickets_last_activity ON support_tickets (last_activity_at DESC)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_messages (
        id serial PRIMARY KEY,
        ticket_id integer NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        sender_user_id integer NOT NULL REFERENCES users(id),
        sender_role varchar(40) NOT NULL,
        body text NOT NULL,
        visibility varchar(10) NOT NULL DEFAULT 'CUSTOMER',
        is_system boolean NOT NULL DEFAULT false,
        read_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT support_messages_visibility_chk
          CHECK (visibility IN ('CUSTOMER','INTERNAL'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_messages_ticket_created ON support_messages (ticket_id, created_at)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_messages_sender ON support_messages (sender_user_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_attachments (
        id serial PRIMARY KEY,
        ticket_id integer NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        message_id integer NULL REFERENCES support_messages(id) ON DELETE CASCADE,
        uploader_user_id integer NOT NULL REFERENCES users(id),
        original_filename text NOT NULL,
        storage_key text NOT NULL UNIQUE,
        mime_type varchar(120) NOT NULL,
        file_size integer NOT NULL,
        visibility varchar(10) NOT NULL DEFAULT 'CUSTOMER',
        created_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT support_attachments_visibility_chk
          CHECK (visibility IN ('CUSTOMER','INTERNAL'))
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_attachments_ticket ON support_attachments (ticket_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_attachments_message ON support_attachments (message_id)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_ticket_history (
        id serial PRIMARY KEY,
        ticket_id integer NOT NULL REFERENCES support_tickets(id) ON DELETE CASCADE,
        actor_user_id integer NULL REFERENCES users(id),
        actor_role varchar(40),
        event_type varchar(60) NOT NULL,
        old_value text,
        new_value text,
        description text,
        created_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_history_ticket_created ON support_ticket_history (ticket_id, created_at)`,
    );

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_feedback (
        id serial PRIMARY KEY,
        ticket_id integer NOT NULL UNIQUE REFERENCES support_tickets(id) ON DELETE CASCADE,
        customer_user_id integer NOT NULL REFERENCES users(id),
        rating integer NOT NULL,
        feedback text,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT support_feedback_rating_chk CHECK (rating BETWEEN 1 AND 5)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_sla_policies (
        id serial PRIMARY KEY,
        priority varchar(10) NOT NULL UNIQUE,
        first_response_minutes integer NOT NULL,
        resolution_minutes integer NOT NULL,
        use_business_hours boolean NOT NULL DEFAULT false,
        updated_by integer NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_settings (
        id integer PRIMARY KEY DEFAULT 1,
        timezone varchar(64) NOT NULL DEFAULT 'Asia/Kolkata',
        business_day_start time NOT NULL DEFAULT '09:00',
        business_day_end time NOT NULL DEFAULT '18:00',
        business_days varchar(20) NOT NULL DEFAULT '1,2,3,4,5,6',
        reopen_window_days integer NOT NULL DEFAULT 7,
        max_customer_urgent_open integer NOT NULL DEFAULT 1,
        sla_warning_minutes integer NOT NULL DEFAULT 30,
        internal_notes_shared_with_agents boolean NOT NULL DEFAULT true,
        last_sla_sweep_at timestamptz,
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT support_settings_single_row_chk CHECK (id = 1)
      )
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS support_kb_articles (
        id serial PRIMARY KEY,
        slug varchar(160) NOT NULL UNIQUE,
        title varchar(200) NOT NULL,
        summary text,
        body text NOT NULL,
        category_id integer NULL REFERENCES support_categories(id) ON DELETE SET NULL,
        is_published boolean NOT NULL DEFAULT false,
        published_at timestamptz,
        created_by integer NULL REFERENCES users(id),
        updated_by integer NULL REFERENCES users(id),
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_kb_published_category ON support_kb_articles (is_published, category_id)`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS idx_support_kb_title_lower ON support_kb_articles (lower(title))`,
    );

    // --- seed: settings singleton -------------------------------------------
    await queryRunner.query(`
      INSERT INTO support_settings (id) VALUES (1)
      ON CONFLICT (id) DO NOTHING
    `);

    // --- seed: categories ----------------------------------------------------
    const categories: Array<[string, number, string]> = [
      ["Account & Login", 1, "Sign-in, passwords and account access"],
      ["Verification", 2, "Farmer, worker and supervisor verification"],
      ["Worker Management", 3, "Worker roster, invitations and assignments"],
      ["Task Management", 4, "Task creation, assignment and completion"],
      ["Attendance", 5, "Check-in, check-out and attendance records"],
      ["Wages & Payments", 6, "Wage calculation, payments and receipts"],
      ["Reports & Analytics", 7, "Dashboards, exports and reports"],
      ["Technical Problems", 8, "Errors, outages and performance issues"],
      ["Other", 9, "Anything that does not fit the categories above"],
    ];
    for (const [name, order, description] of categories) {
      await queryRunner.query(
        `INSERT INTO support_categories (name, description, display_order)
         VALUES ($1, $2, $3) ON CONFLICT (name) DO NOTHING`,
        [name, description, order],
      );
    }

    // --- seed: default SLA policies -----------------------------------------
    const policies: Array<[string, number, number, boolean]> = [
      ["URGENT", 60, 480, false],
      ["HIGH", 240, 1440, false],
      ["MEDIUM", 480, 4320, true],
      ["LOW", 1440, 7200, true],
    ];
    for (const [priority, firstResponse, resolution, businessHours] of policies) {
      await queryRunner.query(
        `INSERT INTO support_sla_policies
           (priority, first_response_minutes, resolution_minutes, use_business_hours)
         VALUES ($1, $2, $3, $4) ON CONFLICT (priority) DO NOTHING`,
        [priority, firstResponse, resolution, businessHours],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS support_kb_articles`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_settings`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_sla_policies`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_feedback`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_ticket_history`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_attachments`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_messages`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_tickets`);
    await queryRunner.query(`DROP TABLE IF EXISTS support_categories`);
    await queryRunner.query(`DROP SEQUENCE IF EXISTS support_ticket_number_seq`);
    // Restore the original role list (a customer care agent row would block
    // this, so the down migration is only expected on a rollback-only DB).
    await queryRunner.query(
      `ALTER TABLE "users" DROP CONSTRAINT IF EXISTS "users_role_chk"`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "users_role_chk" CHECK ("role" IN ('Superuser','TechnicalAdmin','SupervisorVerificationAdmin','OperationsAdmin','Supervisor','Farmer','Worker','Admin','Admin1','Admin2','Admin3','MasterAdmin'))`,
    );
  }
}
