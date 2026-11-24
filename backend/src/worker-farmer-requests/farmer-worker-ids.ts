import { EntityManager } from "typeorm";

/**
 * Workers linked to a farmer: an accepted request is a link, and the legacy
 * assignedFarmerId field still counts as the worker's primary farmer.
 * A worker can be linked to several farmers at once.
 */
export async function farmerWorkerIds(
  manager: EntityManager,
  farmerId: number,
): Promise<number[]> {
  const rows = await manager.query(
    `SELECT u.id
       FROM users u
      WHERE u.role = 'Worker'
        AND (
          u.assigned_farmer_id = $1
          OR EXISTS (
            SELECT 1
              FROM worker_farmer_requests r
             WHERE r.worker_id = u.id
               AND r.farmer_id = $1
               AND r.status = 'accepted'
          )
        )`,
    [farmerId],
  );
  return rows.map((row: any) => Number(row.id));
}

/** Whether a worker currently works for a farmer (either kind of link). */
export async function isWorkerOfFarmer(
  manager: EntityManager,
  farmerId: number,
  workerId: number,
): Promise<boolean> {
  const ids = await farmerWorkerIds(manager, farmerId);
  return ids.includes(Number(workerId));
}
