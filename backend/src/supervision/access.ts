// What a farmer's subscription allows. "full" while a paid term is running; "readonly" once a paid
// term has ended or been cancelled (records, account and outstanding wages stay); "none" before the first.
import { EntityManager } from 'typeorm';
import { todayIst } from '../crops/logic/dates';

export type FarmAccess = 'full' | 'readonly' | 'none';
export const GRACE_DAYS = 7;
export const UNPAID_HOLD_HOURS = 48;
export const RENEWAL_WINDOW_DAYS = 30;

const paid = (alias: string) => `EXISTS (SELECT 1 FROM payments p WHERE p.agreement_id = ${alias}.id AND p.status = 'succeeded')`;
/** SQL condition for the agreement in force on date $n: accepted, paid, started if queued, not ended. */
export const inForce = (alias: string, date: string) =>
  `${alias}.status = 'accepted' AND ${paid(alias)} AND (${alias}.follows_id IS NULL OR ${alias}.start_date <= ${date}) AND (${alias}.end_date IS NULL OR ${alias}.end_date > ${date})`;

export async function farmAccess(manager: EntityManager, farmerId: number): Promise<FarmAccess> {
  const [row] = await manager.query(
    `SELECT EXISTS (SELECT 1 FROM supervision_agreements a WHERE a.farmer_id = $1 AND ${inForce('a', '$2::date')}) AS full,
      EXISTS (SELECT 1 FROM payments WHERE farmer_id = $1 AND status = 'succeeded') AS ever`,
    [farmerId, todayIst()],
  );
  return row.full ? 'full' : row.ever ? 'readonly' : 'none';
}

/** The supervisor can act today: active account with unexpired verification. */
export async function isAvailable(manager: EntityManager, supervisorId: number): Promise<boolean> {
  const [row] = await manager.query(`SELECT 1 AS ok FROM users WHERE id = $1 AND status = 'active' AND verified_until > now()`, [supervisorId]);
  return Boolean(row);
}
