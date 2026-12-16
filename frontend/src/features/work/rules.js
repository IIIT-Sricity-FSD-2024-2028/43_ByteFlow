// Which buttons a person sees on a field issue, and which issues the staff escalations queue lists. Mirrors backend tasks.service actOnIssue.
const LIVE = ['open', 'in_progress', 'escalated']

export function issueActions(issue, user) {
  const reporter = issue.reporterId === user.id
  const staff = ['OperationsAdmin', 'Superuser'].includes(user.role)
  const handler = !reporter && (['Farmer', 'Supervisor'].includes(user.role) || (staff && (issue.escalation || issue.unsupervised)))
  const live = LIVE.includes(issue.status)
  return [
    handler && issue.status === 'open' && ['start', 'Start work'],
    handler && live && ['resolve', 'Mark resolved', true],
    reporter && issue.status === 'resolved' && ['close', 'Confirm fixed'],
    reporter && issue.status === 'resolved' && ['reopen', 'Reopen', true],
    reporter && issue.reopenCount >= 2 && ['open', 'in_progress'].includes(issue.status) && ['escalate', 'Escalate', true],
    (user.role === 'Supervisor' || staff) && issue.escalation === 'open' && ['acknowledge', 'Acknowledge']
  ].filter(Boolean)
}

// Escalated issues, plus issues on farms with no supervisor in force that are not closed yet.
export const escalationQueue = (issues) => issues.filter((i) => i.escalation || (i.unsupervised && i.status !== 'closed'))

// The signed-in worker's own assignment on a shared task. Never the first or last assignee.
export const ownAssignment = (task, userId) => task.workers.find((w) => w.id === userId) ?? null
