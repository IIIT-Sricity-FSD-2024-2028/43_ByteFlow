// What time does to agreements: requests lapse, terms end, renewals begin, reminders go out.
// Safe to run repeatedly; reads of access never depend on it having run.
import { EntityManager } from 'typeorm';
import { addDays, formatDate, todayIst } from '../crops/logic/dates';
import { notify } from '../crops/notices';
import { GRACE_DAYS } from './access';

const LINK = '/farmer/supervision/my-plans';
const PAID = `EXISTS (SELECT 1 FROM payments p WHERE p.agreement_id = a.id AND p.status = 'succeeded')`;

const event = (m: EntityManager, id: number, action: string, detail: string) =>
  m.query(`INSERT INTO supervision_events (agreement_id, action, actor_role, detail) VALUES ($1, $2, 'System', $3)`, [id, action, detail]);

async function expire(m: EntityManager, where: string, detail: string) {
  const [rows] = await m.query(`UPDATE supervision_agreements a SET status = 'expired', updated_at = now() WHERE ${where} AND a.expires_at <= now() RETURNING a.id, a.farmer_id`);
  for (const row of rows) {
    await event(m, row.id, 'expired', detail);
    await m.query(`UPDATE payments SET status = 'cancelled', completed_at = now() WHERE agreement_id = $1 AND status = 'pending'`, [row.id]);
    await notify(m, row.farmer_id, 'Supervision request expired', detail, LINK, `expired:${row.id}`);
  }
}

/** Visits with a supervisor who no longer serves the farm do not stay open. */
export async function dropVisits(m: EntityManager, farmerId: number, supervisorId: number) {
  const [rows] = await m.query(`UPDATE visit_requests SET status = 'cancelled', response_note = 'The supervision agreement ended.'
    WHERE farmer_id = $1 AND supervisor_id = $2 AND status IN ('pending', 'accepted') RETURNING id`, [farmerId, supervisorId]);
  if (rows.length) await m.query(`UPDATE tasks SET status = 'cancelled' WHERE inspection_request_id = ANY($1) AND status = 'pending'`, [rows.map((r: { id: number }) => r.id)]);
}

/** Open crop plans follow the farm to its new supervisor. */
export async function handOver(m: EntityManager, farmerId: number, supervisorId: number) {
  const [old] = await m.query(`SELECT array_agg(DISTINCT supervisor_id) AS ids FROM crop_plans WHERE farmer_id = $1 AND supervisor_id IS NOT NULL AND supervisor_id <> $2 AND status NOT IN ('completed', 'cancelled')`, [farmerId, supervisorId]);
  await m.query(`UPDATE crop_plans SET supervisor_id = $2 WHERE farmer_id = $1 AND supervisor_id IS NOT NULL AND status NOT IN ('completed', 'cancelled')`, [farmerId, supervisorId]);
  for (const id of old.ids ?? []) await dropVisits(m, farmerId, id);
}

export async function settle(m: EntityManager) {
  const today = todayIst();
  await expire(m, `a.status = 'pending'`, 'The supervisor did not respond within 7 days.');
  await expire(m, `a.status = 'changes_requested'`, 'The requested changes were not sent within 7 days.');
  await expire(m, `a.status = 'accepted' AND NOT ${PAID}`, 'Payment was not made within 48 hours, so the place was released.');

  const [ended] = await m.query(`UPDATE supervision_agreements a SET status = 'ended', updated_at = now()
    WHERE a.status = 'accepted' AND a.end_date <= $1 AND ${PAID} RETURNING a.id, a.farmer_id, a.supervisor_id, a.end_date::text AS end`, [today]);
  for (const row of ended) {
    await event(m, row.id, 'ended', 'The term ended.');
  }
  // A paid renewal starts when the term before it is over.
  const due = await m.query(`SELECT a.id, a.farmer_id, a.supervisor_id, a.start_date FROM supervision_agreements a
    WHERE a.status = 'accepted' AND a.follows_id IS NOT NULL AND a.start_date <= $1 AND ${PAID}
      AND NOT EXISTS (SELECT 1 FROM supervision_agreements b WHERE b.id = a.follows_id AND b.status = 'accepted')`, [today]);
  for (const row of due) {
    await m.query(`UPDATE supervision_agreements SET follows_id = NULL, updated_at = now() WHERE id = $1`, [row.id]);
    await event(m, row.id, 'started', 'The renewed term began.');
    await handOver(m, row.farmer_id, row.supervisor_id);
  }
  for (const row of ended) {
    const [next] = await m.query(`SELECT 1 FROM supervision_agreements WHERE farmer_id = $1 AND status = 'accepted' AND follows_id IS NULL`, [row.farmer_id]);
    if (next) continue;
    await dropVisits(m, row.farmer_id, row.supervisor_id);
    await notify(m, row.farmer_id, 'Your supervision term has ended',
      `Your farm is now read-only. Renew within the grace period, which closes on ${formatDate(addDays(row.end, GRACE_DAYS))}, or choose a supervisor any time later.`, LINK, `ended:${row.id}`);
  }

  // Reminders 30 and 7 days before the end, unless a renewal is already paid.
  const ending = await m.query(`SELECT a.id, a.farmer_id, a.end_date::text AS end FROM supervision_agreements a
    WHERE a.status = 'accepted' AND a.follows_id IS NULL AND ${PAID} AND a.end_date <= $1
      AND NOT EXISTS (SELECT 1 FROM supervision_agreements b JOIN payments p ON p.agreement_id = b.id AND p.status = 'succeeded' WHERE b.follows_id = a.id AND b.status = 'accepted')`, [addDays(today, 30)]);
  for (const row of ending) {
    const stage = row.end <= addDays(today, 7) ? 7 : 30;
    await notify(m, row.farmer_id, 'Supervision ends soon', `Your term ends on ${formatDate(row.end)}. Renew now to keep full access.`, LINK, `renew:${row.id}:${stage}`);
  }
}
