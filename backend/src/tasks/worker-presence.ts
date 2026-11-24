/**
 * Workers who are on duty today for a farmer: checked in today (approved or
 * still awaiting the farmer's approval) and not checked out yet.
 */
export async function checkedInWorkerIds(
  query: (sql: string, params: any[]) => Promise<any[]>,
  farmerId: number,
  today: string,
): Promise<Set<number>> {
  const rows = await query(
    `SELECT DISTINCT a."user_id" AS "id"
       FROM "attendance" a
      WHERE a."date" = $1
        AND a."check_in" IS NOT NULL AND a."check_out" IS NULL
        AND a."status" IN ('pending_checkin', 'present')
        AND (a."farmer_id" = $2 OR a."farmer_id" IS NULL)`,
    [today, farmerId],
  );
  return new Set(rows.map((r: any) => Number(r.id)));
}
