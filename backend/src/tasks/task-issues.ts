/**
 * Issues raised about a task. Until such an issue is closed (the farmer
 * resolved it and the worker confirmed the fix) the task is on hold.
 */
export interface BlockingIssue {
  id: number;
  title: string;
  status: string;
}

type Query = (sql: string, params: any[]) => Promise<any[]>;

export async function blockingIssues(query: Query, taskIds: number[]): Promise<Map<number, BlockingIssue>> {
  const map = new Map<number, BlockingIssue>();
  if (!taskIds.length) return map;
  const rows = await query(
    `SELECT DISTINCT ON ("task_id") "task_id" AS "taskId", "id", "title", "status"
       FROM "issues"
      WHERE "task_id" = ANY($1::int[]) AND "status" <> 'closed'
      ORDER BY "task_id", "id" DESC`,
    [taskIds],
  );
  for (const r of rows) map.set(Number(r.taskId), { id: Number(r.id), title: r.title, status: r.status });
  return map;
}

export function holdMessage(issue: BlockingIssue): string {
  return issue.status === "resolved"
    ? `This task is on hold: your farmer resolved the issue "${issue.title}". Confirm the fix in My Issues to continue.`
    : `This task is on hold until the issue "${issue.title}" is resolved by your farmer and confirmed by you.`;
}
