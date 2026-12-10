// Field problems: reported by workers and farmers, handled by farmers and supervisors, escalated if they return.
import React, {useState} from 'react'
import {useSelector} from 'react-redux'
import {CircleAlert} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Form, Frame, Loading, Outcome, PhotoInput, Photos, Section, Tag, day, options, useAction, useRecord} from './shared'

const CATEGORIES = ['crop', 'equipment', 'infrastructure', 'water', 'resources', 'other']

function actionsFor(issue, user) {
  const reporter = issue.reporterId === user.id
  const staff = ['OperationsAdmin', 'Superuser'].includes(user.role)
  const handler = !reporter && (['Farmer', 'Supervisor'].includes(user.role) || (staff && issue.escalation))
  const live = ['open', 'in_progress', 'escalated'].includes(issue.status)
  return [
    handler && issue.status === 'open' && ['start', 'Start work'],
    handler && live && ['resolve', 'Mark resolved', true],
    reporter && issue.status === 'resolved' && ['close', 'Confirm fixed'],
    reporter && issue.status === 'resolved' && ['reopen', 'Reopen', true],
    reporter && issue.reopenCount >= 2 && ['open', 'in_progress'].includes(issue.status) && ['escalate', 'Escalate', true],
    (user.role === 'Supervisor' || staff) && issue.escalation === 'open' && ['acknowledge', 'Acknowledge']
  ].filter(Boolean)
}

function Issue({issue, user, action, reload}) {
  const [note, setNote] = useState('')
  const actions = actionsFor(issue, user)
  return <li><div className="grow">
    <b>{issue.title}</b> <Tag value={issue.status}/> {issue.escalation && <Tag value={issue.escalation === 'open' ? 'escalated' : 'resolved'} label={'escalation ' + issue.escalation}/>}
    <small>{issue.category} · {issue.priority} priority · {issue.reporterName} · {issue.farmerName}’s farm · {day(issue.createdAt)}{issue.taskTitle && ` · holds task “${issue.taskTitle}”`}{issue.location && ` · ${issue.location}`}</small>
    <p>{issue.description}</p>
    <Photos base={`/issues/${issue.id}/photos`} photos={issue.photos}/>
    <details><summary>History</summary><ul className="notes">{issue.events.map(e => <li key={e.id}>{day(e.createdAt)}: {e.actorName} {e.action}{e.note && `, “${e.note}”`}</li>)}</ul></details>
    {issue.reporterId === user.id && issue.status !== 'closed' && issue.photos.length < 3 && <PhotoInput path={`/issues/${issue.id}/photos`} onDone={reload}/>}
    {actions.length > 0 && <div className="rowActions">
      {actions.some(a => a[2]) && <label>Note<input value={note} onChange={e => setNote(e.target.value)} maxLength="1000"/></label>}
      {actions.map(([name, label, needsNote]) => <button key={name} className="outlined" disabled={action.saving || (needsNote && !note.trim())}
        onClick={async () => { if (await action.run(`/issues/${issue.id}/actions/${name}`, 'POST', {note: note.trim() || undefined}, 'Updated.') !== undefined) setNote('') }}>{label}</button>)}
    </div>}
  </div></li>
}

export function Issues({tabs, escalated}) {
  const user = useSelector(s => s.auth.user)
  const canReport = user.role === 'Farmer' || user.role === 'Worker'
  const {data: all, error, reload} = useRecord('/issues')
  const data = escalated ? all?.filter(i => i.escalation) : all
  const tasks = useRecord(user.role === 'Worker' ? '/worker/tasks' : '/issues').data
  const action = useAction(reload)
  const mine = user.role === 'Worker' ? (tasks?.tasks ?? []).filter(t => ['pending', 'in_progress'].includes(t.status)) : []
  return <Frame title={escalated ? 'Escalations' : 'Issues'} about={escalated ? 'Problems that came back and were raised by the person who reported them.' : canReport ? 'Report problems in the field and follow them until they are fixed.' : 'Problems reported on farms you look after.'} tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <Section title={escalated ? 'Escalated issues' : 'Reported issues'}>{data.length ? <ul className="rows">{data.map(i => <Issue key={i.id} issue={i} user={user} action={action} reload={reload}/>)}</ul>
      : <Empty icon={CircleAlert} title="No issues">Nothing has been reported.</Empty>}</Section>}
    {canReport && <Section title="Report an issue"><Form button="Report issue" saving={action.saving} submit={body => action.run('/issues', 'POST', body, 'Issue reported.')} fields={[
      {name: 'title', label: 'Title', required: true, min: 3, max: 120},
      {name: 'category', label: 'Category', type: 'select', required: true, options: options(CATEGORIES)},
      {name: 'priority', label: 'Priority', type: 'select', required: true, options: options(['medium', 'low', 'high'])},
      {name: 'location', label: 'Where on the farm', max: 200},
      ...(mine.length ? [{name: 'taskId', label: 'Task it stops', type: 'select', numeric: true, options: mine.map(t => [t.id, t.title])}] : []),
      {name: 'description', label: 'What is wrong', type: 'textarea', required: true, min: 10, max: 2000}
    ]}/><p className="notes">Photos can be added after reporting.</p></Section>}
  </Frame>
}
