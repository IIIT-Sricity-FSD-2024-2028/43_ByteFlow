-- Removes every Farmer, Supervisor and Worker account and all of their data.
-- Keeps: admin accounts, crop reference data (ref_*), roles and permissions,
-- support categories / SLA / settings / KB articles, and admin & system logs.
-- Runs as one transaction: if any step fails, nothing is deleted.
-- Take a backup first (see the commands that came with this file).

\set ON_ERROR_STOP on
BEGIN;

CREATE TEMP TABLE end_users ON COMMIT DROP AS
  SELECT id FROM users WHERE role IN ('Farmer', 'Supervisor', 'Worker');

SELECT 'end users to delete' AS step, count(*) FROM end_users;

-- Tasks (task_workers and task_tips go with them)
DELETE FROM task_tips    WHERE farmer_id IN (SELECT id FROM end_users) OR worker_id IN (SELECT id FROM end_users);
DELETE FROM task_workers WHERE worker_id IN (SELECT id FROM end_users);
DELETE FROM tasks        WHERE created_by IN (SELECT id FROM end_users) OR claimed_by IN (SELECT id FROM end_users);

-- Wages and payments
DELETE FROM worker_payments WHERE farmer_id IN (SELECT id FROM end_users) OR worker_id IN (SELECT id FROM end_users);
DELETE FROM wages           WHERE user_id IN (SELECT id FROM end_users);
DELETE FROM payments        WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);

-- Crop planning (versions, events, progress go with the plans), crops, farm data
DELETE FROM crop_history WHERE farmer_id IN (SELECT id FROM end_users);
DELETE FROM crop_plans   WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);
DELETE FROM crops        WHERE created_by IN (SELECT id FROM end_users);
DELETE FROM soil_tests   WHERE farmer_id IN (SELECT id FROM end_users);
DELETE FROM farm_plots   WHERE farmer_id IN (SELECT id FROM end_users);
DELETE FROM farm_soil_estimates WHERE farmer_id IN (SELECT id FROM end_users);
DELETE FROM farm_locations      WHERE farmer_id IN (SELECT id FROM end_users);
DELETE FROM weather_warnings    WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);

-- Supervision, inspections, suggestions
DELETE FROM supervisions        WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);
DELETE FROM inspections         WHERE farmer_id IN (SELECT id FROM end_users) OR created_by IN (SELECT id FROM end_users);
DELETE FROM inspection_requests WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);
DELETE FROM suggestions         WHERE farmer_id IN (SELECT id FROM end_users) OR supervisor_id IN (SELECT id FROM end_users);
DELETE FROM supervisor_verifications WHERE user_id IN (SELECT id FROM end_users);
DELETE FROM verification_audit_log   WHERE user_id IN (SELECT id FROM end_users);

-- Workers' attendance, leaves, farmer requests
DELETE FROM attendance             WHERE user_id IN (SELECT id FROM end_users) OR farmer_id IN (SELECT id FROM end_users);
DELETE FROM leaves                 WHERE user_id IN (SELECT id FROM end_users);
DELETE FROM worker_farmer_requests WHERE farmer_id IN (SELECT id FROM end_users) OR worker_id IN (SELECT id FROM end_users);

-- Farmer's finance and resources, issues
DELETE FROM finance   WHERE created_by IN (SELECT id FROM end_users);
DELETE FROM resources WHERE created_by IN (SELECT id FROM end_users);
DELETE FROM issues    WHERE reporter_id IN (SELECT id FROM end_users) OR assignee_id IN (SELECT id FROM end_users);

-- Support tickets raised by end users (messages, history, feedback, attachments go with them)
DELETE FROM support_tickets        WHERE customer_user_id IN (SELECT id FROM end_users);
DELETE FROM support_messages       WHERE sender_user_id   IN (SELECT id FROM end_users);
DELETE FROM support_ticket_history WHERE actor_user_id    IN (SELECT id FROM end_users);
DELETE FROM support_feedback       WHERE customer_user_id IN (SELECT id FROM end_users);
DELETE FROM support_attachments    WHERE uploader_user_id IN (SELECT id FROM end_users);

-- Messages, notifications, permissions
DELETE FROM messages         WHERE sender_id IN (SELECT id FROM end_users) OR receiver_id IN (SELECT id FROM end_users);
DELETE FROM notifications    WHERE user_id IN (SELECT id FROM end_users);
DELETE FROM user_permissions WHERE user_id IN (SELECT id FROM end_users);

-- Finally the accounts themselves
DELETE FROM users WHERE id IN (SELECT id FROM end_users);

SELECT role, count(*) FROM users GROUP BY role ORDER BY role;

COMMIT;
