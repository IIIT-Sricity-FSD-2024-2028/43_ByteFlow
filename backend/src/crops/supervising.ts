// A supervisor is assigned only while their agreement is accepted, paid and running.
import { EntityManager } from 'typeorm';
import { inForce, isAvailable } from '../supervision/access';
import { todayIst } from './logic/dates';

const current = (extra = '') => `SELECT a.farmer_id AS "farmerId", a.supervisor_id AS "supervisorId" FROM supervision_agreements a WHERE ${inForce('a', '$1::date')} ${extra}`;

export async function supervisorOf(manager: EntityManager, farmerId: number): Promise<number | null> {
  const [row] = await manager.query(current('AND a.farmer_id = $2 ORDER BY a.id DESC LIMIT 1'), [todayIst(), farmerId]);
  return row?.supervisorId ?? null;
}
/** The assigned supervisor, only if they can act. Used before anything that waits on them. */
export async function availableSupervisor(manager: EntityManager, farmerId: number): Promise<number | null> {
  const id = await supervisorOf(manager, farmerId);
  return id && (await isAvailable(manager, id)) ? id : null;
}
export async function supervisedFarmers(manager: EntityManager, supervisorId: number): Promise<number[]> {
  const rows = await manager.query(current('AND a.supervisor_id = $2'), [todayIst(), supervisorId]);
  return [...new Set<number>(rows.map((r: { farmerId: number }) => r.farmerId))];
}
export async function pairs(manager: EntityManager): Promise<{ farmerId: number; supervisorId: number }[]> {
  return manager.query(current(), [todayIst()]);
}
