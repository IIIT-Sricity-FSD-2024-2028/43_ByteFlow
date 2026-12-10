// The staff side: ticket queue and workstation, knowledge base and support settings.
import React, {useState} from 'react'
import {useSelector} from 'react-redux'
import {Link, useParams} from 'react-router-dom'
import {when} from '../staff/ui'
import {Confirm, Form, Frame, Loading, Outcome, Section, Table, Tabs, options, useAction, useRecord} from '../work/shared'
import {Articles, Conversation, Status} from './shared'

const WORKERS = ['CustomerCareAgent', 'Superuser']
const PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'URGENT']

export function Tickets() {
  const me = useSelector(s => s.auth.user)
  const {data, error, reload} = useRecord('/admin/support/tickets')
  const [view, setView] = useState('open')
  const rows = (data?.tickets ?? []).filter(t => {
    const open = !['RESOLVED', 'CLOSED'].includes(t.status)
    return view === 'all' || (view === 'done' ? !open : open && (view === 'open' || (view === 'mine' ? t.agentId === me.id : !t.agentId)))
  })
  return <Frame title="Support tickets" about="Questions and problems sent to FarmOps, ordered by resolution deadline.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <Section title="Queue" action={<label>Show <select value={view} onChange={e => setView(e.target.value)}><option value="open">Open</option><option value="mine">Mine</option><option value="free">Unassigned</option><option value="done">Resolved</option><option value="all">All</option></select></label>}>
      <Table label="Tickets" rows={rows} empty="No tickets here." columns={[
        ['Subject', t => <><Link className="link" to={`/staff/tickets/${t.id}`}>{t.subject}</Link><small>{t.category} · {t.requesterName}, {t.requesterRole}</small></>],
        ['Priority', t => t.priority.toLowerCase()], ['Status', t => <><Status value={t.status}/>{t.overdue && <span className="tag bad">Overdue</span>}{t.escalatedAt && <span className="tag bad">Escalated</span>}</>],
        ['Owner', t => t.agentName ?? 'Nobody'], ['Due', t => when(t.resolutionDue)]]}/>
    </Section>}
  </Frame>
}

export function Ticket() {
  const {id} = useParams()
  const me = useSelector(s => s.auth.user)
  const path = `/admin/support/tickets/${id}`
  const {data: t, error, reload} = useRecord(path)
  const queue = useRecord('/admin/support/tickets').data
  const action = useAction(reload)
  const works = WORKERS.includes(me.role)
  const owner = t && (t.agentId === me.id || me.role === 'Superuser')
  const run = (suffix, method, body, done) => action.run(path + suffix, method, body, done)
  const text = (label, button, submit) => <Form saving={action.saving} button={button} submit={submit} fields={[{name: 'body', label, type: 'textarea', required: true, max: 4000}]}/>
  return <Frame title={t?.subject ?? 'Ticket'} about={t && `${t.category} · ${t.requesterName}, ${t.requesterRole} · ${t.priority.toLowerCase()} priority`}>
    <p><Link to="/staff/tickets">All tickets</Link></p>
    <Loading data={t} error={error} retry={reload}/>
    <Outcome action={action}/>
    {t && <>
      <Section title="Conversation" action={<Status value={t.status}/>}>
        <dl className="facts"><dt>Owner</dt><dd>{t.agentName ?? 'Nobody'}</dd>
          <dt>First response</dt><dd>{t.firstRespondedAt ? when(t.firstRespondedAt) : `Due ${when(t.firstResponseDue)}`}</dd>
          <dt>Resolution</dt><dd>{t.resolvedAt ? when(t.resolvedAt) : `Due ${when(t.resolutionDue)}`}{t.overdue && ' (overdue)'}</dd>
          {t.rating && <><dt>Service rating</dt><dd>{t.rating} / 5 {t.feedback}</dd></>}</dl>
        <Conversation ticket={t} base={path}/>
      </Section>
      {works && t.status !== 'CLOSED' && <>
        {!t.agentId && <p><button type="button" className="primary" disabled={action.saving} onClick={() => run('/claim', 'POST', undefined, 'The ticket is yours.')}>Take this ticket</button></p>}
        {owner && t.status !== 'RESOLVED' && <>
          <Section title="Reply to the requester"><Form saving={action.saving} button="Send reply" submit={({needsCustomer, ...body}) => run('/messages', 'POST', {...body, needsCustomer}, 'Sent.')} fields={[
            {name: 'body', label: 'Reply', type: 'textarea', required: true, max: 4000}, {name: 'needsCustomer', label: 'I need more information from them', type: 'tick'}]}/></Section>
          <Section title="Resolve">{text('Resolution, sent to the requester', 'Resolve ticket', body => run('/resolve', 'POST', body, 'Resolved.'))}</Section>
        </>}
        <Section title="Staff note">{text('Only staff see this', 'Add note', body => run('/messages', 'POST', {...body, internal: true}, 'Note added.'))}</Section>
        {owner && <Section title="Priority and ownership">
          <Form saving={action.saving} button="Set priority" reset={false} initial={{priority: t.priority}} submit={body => run('/priority', 'PATCH', body, 'Priority changed.')} fields={[{name: 'priority', label: 'Priority', type: 'select', required: true, options: options(PRIORITIES)}]}/>
          <Form saving={action.saving} button="Transfer" submit={body => run('/assign', 'POST', body, 'Transferred.')} fields={[{name: 'agentId', label: 'Transfer to', type: 'select', required: true, numeric: true, options: (queue?.agents ?? []).filter(a => a.id !== t.agentId).map(a => [a.id, a.name])}]}/>
          {text('Why does this need the Super Admin?', 'Escalate', body => run('/escalate', 'POST', body, 'Escalated.'))}
        </Section>}
      </>}
    </>}
  </Frame>
}

function ArticleForm({article, categories, action, done}) {
  return <Form saving={action.saving} button={article ? 'Save article' : 'Add article'} reset={!article} initial={article ?? {status: 'draft'}}
    submit={body => action.run(`/admin/support/articles${article ? '/' + article.id : ''}`, article ? 'PATCH' : 'POST', body, done)} fields={[
      {name: 'title', label: 'Title', required: true, min: 5, max: 150},
      {name: 'categoryId', label: 'Category', type: 'select', required: true, numeric: true, options: categories.map(c => [c.id, c.name])},
      {name: 'status', label: 'Visibility', type: 'select', required: true, options: [['draft', 'Draft, staff only'], ['published', 'Published']]},
      {name: 'body', label: 'Article', type: 'textarea', required: true, min: 20, max: 20000}]}/>
}

export function Knowledge() {
  const superAdmin = useSelector(s => s.auth.user.role === 'Superuser')
  const {data, error, reload} = useRecord('/admin/support/articles')
  const categories = useRecord('/admin/support/categories').data ?? []
  const action = useAction(reload)
  return <Frame title="Knowledge base" about="Help articles. Published ones are shown to farmers, workers and supervisors.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <Section title="Articles"><Articles articles={data} action={superAdmin ? a => <ArticleForm article={a} categories={categories} action={action} done="Saved."/> : undefined}/></Section>}
    {superAdmin && <Section title="New article"><ArticleForm categories={categories} action={action} done="Article added."/></Section>}
  </Frame>
}

export function SupportSettings() {
  const {data, error, reload} = useRecord('/admin/support/settings')
  const action = useAction(reload)
  const r = data?.report
  return <Frame title="Support management" about="Performance, categories and response targets.">
    <Tabs items={[['/staff/support-settings', 'Management'], ['/staff/tickets', 'Tickets']]}/>
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <>
      <Section title="All tickets"><dl className="facts">{[['Received', r.total], ['Open', r.open], ['Missed deadlines', r.missedDeadlines], ['Average rating', r.rating ?? '—'], ['Average hours to resolve', r.hoursToResolve ?? '—']].map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></Section>
      <Section title="By agent"><Table label="Agents" rows={data.byAgent} empty="No tickets have been taken yet." columns={[['Agent', a => a.name], ['Tickets', a => a.tickets], ['Resolved', a => a.resolved], ['Rating', a => a.rating ?? '—']]}/></Section>
      <Section title="Categories"><Table label="Categories" rows={data.categories} columns={[['Name', c => c.name], ['State', c => c.active ? 'In use' : 'Retired'],
        ['', c => <Confirm label={c.active ? 'Retire' : 'Restore'} title={c.name} text="This changes what people can choose for new tickets." action={() => action.run(`/admin/support/categories/${c.id}`, 'PATCH', {name: c.name, active: !c.active}, 'Saved.')}/>]]}/>
        <Form saving={action.saving} button="Add category" submit={body => action.run('/admin/support/categories', 'POST', body, 'Added.')} fields={[{name: 'name', label: 'New category', required: true, min: 3, max: 60}]}/></Section>
      <Section title="Response targets">{data.policies.map(p => <Form key={p.priority} saving={action.saving} button={`Save ${p.priority.toLowerCase()}`} reset={false} initial={p}
        submit={body => action.run('/admin/support/policies', 'PATCH', {priority: p.priority, ...body}, 'Saved.')} fields={[
          {name: 'firstResponseMinutes', label: `${p.priority.toLowerCase()}: first response (minutes)`, type: 'number', step: '1', min: 15, required: true},
          {name: 'resolutionMinutes', label: 'Resolution (minutes)', type: 'number', step: '1', min: 15, required: true}]}/>)}</Section>
    </>}
  </Frame>
}
