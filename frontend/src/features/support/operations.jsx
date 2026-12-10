// Incidents and the technical error log.
import React from 'react'
import {useSelector} from 'react-redux'
import {when} from '../staff/ui'
import {Form, Frame, Loading, Outcome, Section, Table, Tag, options, useAction, useRecord} from '../work/shared'

const SEVERITIES = ['low', 'medium', 'high', 'critical']
const STATES = ['open', 'investigating', 'resolved']

export function Incidents() {
  const {data, error, reload} = useRecord('/admin/incidents')
  const action = useAction(reload)
  return <Frame title="Incidents" about="Operational and security problems, with who is working on them and what was done.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <>
      <Section title="Incidents">{data.incidents.length ? data.incidents.map(i => <details key={i.id} className="more-details">
        <summary>{i.title} <Tag value={i.status}/> <small>{i.kind} · {i.severity}{i.farmer && ` · ${i.farmer}`} · {i.assignee ?? 'unassigned'}</small></summary>
        <p className="preserve">{i.description}</p>
        <ul className="rows">{i.notes.map(n => <li key={n.id}><span className="grow">{n.note}<small>{n.author}{n.status && ` · set ${n.status}`}</small></span><small>{when(n.createdAt)}</small></li>)}</ul>
        <Form saving={action.saving} button="Record update" submit={body => action.run(`/admin/incidents/${i.id}`, 'PATCH', body, 'Updated.')} fields={[
          {name: 'status', label: 'New status', type: 'select', hint: 'Unchanged', options: options(STATES)},
          {name: 'assigneeId', label: 'Assign to', type: 'select', numeric: true, hint: 'Unchanged', options: data.staff.map(s => [s.id, s.name])},
          {name: 'note', label: 'Note', type: 'textarea', required: true, min: 3, max: 2000}]}/>
      </details>) : <p className="empty">No incidents recorded.</p>}</Section>
      <Section title="Record an incident"><Form saving={action.saving} button="Record incident" submit={body => action.run('/admin/incidents', 'POST', body, 'Recorded.')} fields={[
        {name: 'kind', label: 'Kind', type: 'select', required: true, options: options(data.kinds)},
        {name: 'severity', label: 'Severity', type: 'select', required: true, options: options(SEVERITIES)},
        ...(data.farmers.length ? [{name: 'farmerId', label: 'Affected farm', type: 'select', numeric: true, options: data.farmers.map(f => [f.id, f.name])}] : []),
        {name: 'title', label: 'Title', required: true, min: 5, max: 150},
        {name: 'description', label: 'What is happening?', type: 'textarea', required: true, min: 10, max: 2000}]}/></Section>
    </>}
  </Frame>
}

export function ErrorLog() {
  const works = useSelector(s => ['TechnicalAdmin', 'Superuser'].includes(s.auth.user.role))
  const {data, error, reload} = useRecord('/admin/errors')
  const action = useAction(reload)
  return <Frame title="Error log" about="Server failures, grouped. Request contents are not recorded.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <>
      <Section title="Errors">{data.errors.length ? data.errors.map(e => <details key={e.id} className="more-details">
        <summary>{e.method} {e.path} <Tag value={e.status === 'new' ? 'open' : e.status} label={e.status}/> <small>{e.count} time(s), last {when(e.lastSeen)}</small></summary>
        <p>{e.name}: {e.message}</p>{e.note && <p className="hint">{e.note}</p>}
        {works && <Form saving={action.saving} button="Update" submit={body => action.run(`/admin/errors/${e.id}`, 'PATCH', body, 'Updated.')} fields={[
          {name: 'status', label: 'Status', type: 'select', required: true, options: options(['investigating', 'resolved', 'new'])}, {name: 'note', label: 'Note', type: 'textarea', max: 1000}]}/>}
      </details>) : <p className="empty">No server errors recorded.</p>}</Section>
      <Section title="Requests since the server started"><Table label="API metrics" rows={data.metrics.map(m => ({...m, id: m.route}))} empty="No requests yet." columns={[
        ['Route', m => m.route], ['Requests', m => m.requests], ['Server errors', m => m.errors], ['Average ms', m => m.averageMs]]}/></Section>
    </>}
  </Frame>
}
