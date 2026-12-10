// The farmer's tasks, inventory, visits and money.
import React, {useState} from 'react'
import {Link, Navigate, Route, useNavigate, useParams} from 'react-router-dom'
import {CalendarDays, ClipboardList, Package, Wallet} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Issues} from './issues'
import {Confirm, Form, Frame, Loading, Outcome, Photos, Section, Table, Tabs, Tag, day, options, rupees, todayIso, useAction, useRecord} from './shared'

// ---- Tasks ----
const taskTabs = <Tabs items={[['/farmer/tasks', 'Tasks'], ['/farmer/tasks/issues', 'Issues']]}/>
const who = t => t.mode === 'inspection' ? `Supervisor: ${t.supervisorName}` : t.workers.length ? t.workers.map(w => `${w.name}${w.response === 'accepted' ? '' : ` (${w.response})`}`).join(', ') : t.mode === 'open' ? 'Open to checked-in workers' : 'Nobody yet'

function Tasks() {
  const {data, error, reload} = useRecord('/farmer/tasks')
  const plans = useRecord('/farmer/task-activities')
  const team = useRecord('/farmer/team').data
  const action = useAction(() => { reload(); plans.reload() })
  const [show, setShow] = useState('')
  const activities = (plans.data ?? []).flatMap(p => p.activities.map(a => [`${p.planId}|${a.id}`, `${p.cropName}: ${a.title} (${day(a.start)})`]))
  const present = (team?.staff ?? []).filter(w => w.checkedIn).map(w => [w.workerId, w.worker.name])
  const rows = (data ?? []).filter(t => !show || t.status === show)
  function create({activity, ...body}) {
    const [planId, activityId] = activity.split('|')
    return action.run('/farmer/tasks', 'POST', {...body, planId: Number(planId), activityId}, 'Task created.')
  }
  return <Frame title="Tasks" about="Work from your crop timelines, assigned to workers who are checked in." tabs={taskTabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <Section title="All tasks">
      <div className="formGrid"><label>Show<select value={show} onChange={e => setShow(e.target.value)}><option value="">All</option>
        {options(['pending', 'in_progress', 'pending_review', 'completed', 'unfinished', 'cancelled']).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
      {rows.length ? <Table label="Tasks" rows={rows} columns={[
        ['Task', t => <><Link to={'/farmer/tasks/' + t.id}>{t.title}</Link><small>{t.mode === 'inspection' ? 'Farm visit' : t.cropName}{t.hold && ' · on hold: ' + t.hold.title}</small></>],
        ['Due', t => day(t.deadline)], ['Priority', t => t.priority], ['Workers', who],
        ['Status', t => <><Tag value={t.status}/>{t.status === 'in_progress' && <small>{t.progress}%</small>}</>]
      ]}/> : <Empty icon={ClipboardList} title="No tasks">Create one below from an accepted crop timeline.</Empty>}
    </Section>}
    <Section title="New task">{!plans.data ? <Loading data={plans.data} error={plans.error} retry={plans.reload}/> : !activities.length
      ? <Empty icon={ClipboardList} title="No activity to work on" to="/farmer/crops/plans" action="View crop plans">Tasks come from an accepted crop timeline.</Empty>
      : <Form button="Create task" saving={action.saving} submit={create} fields={[
        {name: 'activity', label: 'Crop activity', type: 'select', required: true, options: activities, wide: true},
        {name: 'title', label: 'Title', required: true, min: 3, max: 120},
        {name: 'priority', label: 'Priority', type: 'select', required: true, options: options(['medium', 'low', 'high'])},
        {name: 'deadline', label: 'Deadline', type: 'date', required: true, min: todayIso()},
        {name: 'estimatedHours', label: 'Estimated hours of work', type: 'number', required: true, min: 0.25, max: 500, step: '0.25'},
        {name: 'location', label: 'Location on farm', max: 200}, {name: 'equipment', label: 'Equipment needed', max: 200},
        {name: 'mode', label: 'Who does it', type: 'select', required: true, options: [['direct', 'Workers I choose'], ['open', 'Announce: first checked-in worker takes it']]},
        {name: 'tip', label: 'Tip for announced task (₹)', type: 'number', min: 0, max: 5000},
        {name: 'workerIds', label: 'Assign to (checked in today)', type: 'checks', options: present, hint: 'No worker is checked in. You can create the task and assign it later.'},
        {name: 'description', label: 'Instructions', type: 'textarea', max: 2000}
      ]}/>}</Section>
  </Frame>
}

function Task() {
  const {taskId} = useParams()
  const {data, error, reload} = useRecord('/farmer/tasks')
  const team = useRecord('/farmer/team').data
  const action = useAction(reload)
  const [note, setNote] = useState('')
  const t = data?.find(x => String(x.id) === taskId)
  const present = (team?.staff ?? []).filter(w => w.checkedIn).map(w => [w.workerId, w.worker.name])
  const post = (path, body, message) => action.run(`/farmer/tasks/${taskId}/${path}`, 'POST', body, message)
  return <Frame title={t?.title ?? 'Task'} tabs={taskTabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && !t && <Empty icon={ClipboardList} title="Task not found" to="/farmer/tasks" action="Back to tasks"/>}
    {t && <>
      <Section title="Details" action={<Tag value={t.status}/>}><dl className="facts">
        {t.cropName && <><dt>Crop</dt><dd>{t.cropName}</dd></>}<dt>Due</dt><dd>{day(t.deadline)}</dd><dt>Priority</dt><dd>{t.priority}</dd>{t.mode !== 'inspection' && <><dt>Estimated</dt><dd>{t.estimatedHours} hours</dd></>}
        <dt>Workers</dt><dd>{who(t)}</dd><dt>Progress</dt><dd>{t.progress}%</dd>
        {t.location && <><dt>Location</dt><dd>{t.location}</dd></>}{t.equipment && <><dt>Equipment</dt><dd>{t.equipment}</dd></>}
        {t.tip > 0 && <><dt>Tip</dt><dd>{rupees(t.tip)}</dd></>}{t.description && <><dt>Instructions</dt><dd>{t.description}</dd></>}
        {t.note && <><dt>Worker’s note</dt><dd>{t.note}</dd></>}{t.reviewNote && <><dt>Your review note</dt><dd>{t.reviewNote}</dd></>}
        {t.hold && <><dt>On hold</dt><dd><Link to="/farmer/tasks/issues">{t.hold.title}</Link></dd></>}
      </dl></Section>
      {t.status === 'pending_review' && <Section title="Check the work">
        <label>Note (required to send back)<textarea value={note} onChange={e => setNote(e.target.value)} maxLength="1000"/></label>
        <div className="actions"><button className="primary" disabled={action.saving} onClick={() => post('review', {decision: 'approve', note: note || undefined}, 'Work approved.')}>Approve work</button>
          <button className="outlined" disabled={action.saving || !note.trim()} onClick={() => post('review', {decision: 'send-back', note}, 'Sent back to the worker.')}>Send back</button></div>
      </Section>}
      {t.status === 'pending' && t.mode !== 'inspection' && <Section title="Assign">
        <Form button="Assign" saving={action.saving} submit={body => post('assign', {workerIds: body.workerIds ?? []}, 'Assigned.')} fields={[{name: 'workerIds', label: 'Checked in today', type: 'checks', options: present, hint: 'No worker is checked in.'}]}/>
      </Section>}
      {t.mode === 'open' && ['pending', 'in_progress', 'pending_review', 'completed'].includes(t.status) && <Section title="Tip">
        <Form key={t.tip} button="Save tip" reset={false} initial={{tip: t.tip}} saving={action.saving} submit={body => action.run(`/farmer/tasks/${taskId}/tip`, 'PUT', {tip: body.tip ?? 0}, 'Tip saved.')} fields={[{name: 'tip', label: 'Tip (₹)', type: 'number', min: 0, max: 5000}]}/>
      </Section>}
      {t.mode !== 'inspection' && !['completed', 'cancelled'].includes(t.status) && <Confirm label="Cancel task" title="Cancel this task?" text="The workers are told. This cannot be undone." action={() => post('cancel', undefined, 'Task cancelled.')}/>}
    </>}
  </Frame>
}

// ---- Inventory ----
const TYPES = ['seeds', 'fertilizer', 'pesticide', 'equipment', 'water', 'fuel', 'other']
const REFERENCE = {
  fertilizer: [['brand', 'Brand'], ['nutrientContent', 'Nutrient content'], ['dosage', 'Dosage'], ['applicationMethod', 'Application method'], ['timing', 'Timing'], ['cropsStage', 'Crop stage'], ['suitableCrops', 'Suitable crops']],
  pesticide: [['brand', 'Brand'], ['targetPests', 'Target pests'], ['modeOfAction', 'Mode of action'], ['dosage', 'Dosage'], ['preHarvestInterval', 'Pre-harvest interval'], ['residualEffect', 'Residual effect'], ['suitableCrops', 'Suitable crops'], ['effectiveness', 'Effectiveness']]
}
const stockTabs = <Tabs items={[['/farmer/inventory', 'All stock'], ['/farmer/inventory/fertilizers', 'Fertilizers'], ['/farmer/inventory/pesticides', 'Pesticides'], ['/farmer/inventory/new', 'Add item']]}/>

function Inventory({type}) {
  const {data, error, reload} = useRecord('/farmer/inventory')
  const [filter, setFilter] = useState('')
  const kind = type ?? filter
  const rows = (data ?? []).filter(i => !kind || i.type === kind)
  const low = (data ?? []).filter(i => i.status !== 'good')
  const columns = type ? [
    ['Name', i => <><Link to={`/farmer/inventory/${i.id}/edit`}>{i.name}</Link><small>{i.details.brand}</small></>],
    ...REFERENCE[type].slice(1).map(([key, label]) => [label, i => i.details[key] ?? '—']),
    ['In stock', i => `${i.quantity} ${i.unit}`]
  ] : [
    ['Item', i => <><Link to={`/farmer/inventory/${i.id}/edit`}>{i.name}</Link><small>{i.location}</small></>],
    ['Type', i => i.type], ['In stock', i => `${i.quantity} ${i.unit}`], ['Warn at', i => `${i.threshold} ${i.unit}`],
    ['Status', i => <Tag value={i.status} label={i.status === 'good' ? 'in stock' : i.status === 'out' ? 'out of stock' : 'low'}/>]
  ]
  return <Frame title={type === 'fertilizer' ? 'Fertilizers' : type === 'pesticide' ? 'Pesticides' : 'Inventory'} about="What the farm holds, and what is running low." tabs={stockTabs}>
    <Loading data={data} error={error} retry={reload}/>
    {data && !type && low.length > 0 && <div className="advisory"><b>Running low</b><p>{low.map(i => `${i.name} (${i.quantity} ${i.unit})`).join(', ')}</p></div>}
    {data && <Section title="Stock" action={<Link to="/farmer/inventory/new">Add item</Link>}>
      {!type && <div className="formGrid"><label>Category<select value={filter} onChange={e => setFilter(e.target.value)}><option value="">All</option>{options(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>}
      {rows.length ? <Table label="Inventory" rows={rows} columns={columns}/> : <Empty icon={Package} title="Nothing recorded" to="/farmer/inventory/new" action="Add item">Add what you hold to track it.</Empty>}
    </Section>}
  </Frame>
}

function Item() {
  const {resourceId} = useParams(), navigate = useNavigate()
  const {data, error, reload} = useRecord('/farmer/inventory')
  const plans = useRecord('/farmer/finance').data
  const tasks = useRecord('/farmer/tasks').data
  const action = useAction(reload)
  const item = data?.find(i => String(i.id) === resourceId)
  const [type, setType] = useState('seeds')
  const kind = item?.type ?? type
  async function save(body) {
    const details = Object.fromEntries((REFERENCE[body.type] ?? []).map(([key]) => [key, body[key]]).filter(([, v]) => v))
    const clean = Object.fromEntries(Object.entries(body).filter(([k]) => !Object.values(REFERENCE).flat().some(([key]) => key === k)))
    const done = await action.run('/farmer/inventory' + (item ? '/' + item.id : ''), item ? 'PUT' : 'POST', {...clean, details}, 'Saved.')
    if (done !== undefined && !item) navigate('/farmer/inventory')
    return done
  }
  if (resourceId && data && !item) return <Navigate replace to="/farmer/inventory"/>
  return <Frame title={item?.name ?? (resourceId ? 'Item' : 'Add item')} tabs={stockTabs}>
    <Outcome action={action}/>{resourceId && <Loading data={data} error={error} retry={reload}/>}
    {item && <Section title={`In stock: ${item.quantity} ${item.unit}`} action={<Tag value={item.status}/>}>
      <Form button="Record" saving={action.saving} submit={body => action.run(`/farmer/inventory/${item.id}/movements`, 'POST', body, 'Stock updated.')} fields={[
        {name: 'kind', label: 'Entry', type: 'select', required: true, options: [['add', 'Add stock'], ['use', 'Use stock'], ['correct', 'Correct the count']]},
        {name: 'quantity', label: `Quantity (${item.unit})`, type: 'number', required: true, min: 0},
        {name: 'cost', label: 'Cost, if bought (₹)', type: 'number', min: 0},
        {name: 'date', label: 'Date', type: 'date', max: todayIso()},
        {name: 'planId', label: 'For crop', type: 'select', numeric: true, options: (plans?.crops ?? []).map(c => [c.planId, c.name])},
        {name: 'taskId', label: 'For task', type: 'select', numeric: true, options: (tasks ?? []).map(t => [t.id, t.title])},
        {name: 'note', label: 'Note', max: 500}
      ]}/>
      <Table label="Stock history" rows={item.movements} empty="No stock entries yet." columns={[
        ['Date', m => day(m.date)], ['Entry', m => m.kind === 'add' ? 'Added' : m.kind === 'use' ? 'Used' : 'Corrected'],
        ['Quantity', m => `${m.quantity > 0 ? '+' : ''}${m.quantity} ${item.unit}`], ['Cost', m => m.cost ? rupees(m.cost) : '—'], ['Note', m => m.note ?? '—']
      ]}/>
    </Section>}
    {(!resourceId || item) && <Section title={item ? 'Item details' : 'New item'}>
      {!item && <div className="formGrid"><label>Category<select value={type} onChange={e => setType(e.target.value)}>{options(TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>}
      <Form key={(item?.id ?? 'new') + kind} button={item ? 'Save changes' : 'Add item'} reset={false} saving={action.saving} submit={save} initial={item ? {...item, ...item.details} : {type: kind}} fields={[
        ...(item ? [{name: 'type', label: 'Category', type: 'select', required: true, options: options(TYPES)}] : [{name: 'type', label: 'Category', type: 'select', required: true, options: options([kind])}]),
        {name: 'name', label: 'Name', required: true, max: 120}, {name: 'unit', label: 'Unit (kg, litre, piece)', required: true, max: 20},
        ...(item ? [] : [{name: 'quantity', label: 'Opening quantity', type: 'number', min: 0}]),
        {name: 'threshold', label: 'Warn when at or below', type: 'number', required: true, min: 0},
        {name: 'location', label: 'Stored at', max: 120}, {name: 'notes', label: 'Notes', max: 500},
        ...(REFERENCE[kind] ?? []).map(([name, label]) => ({name, label, max: 300}))
      ]}/>
      {item && <Confirm label="Delete item" title="Delete this item?" text="Its stock history is deleted too." action={async () => { if (await action.run('/farmer/inventory/' + item.id, 'DELETE', undefined, 'Deleted.') !== undefined) navigate('/farmer/inventory') }}/>}
    </Section>}
  </Frame>
}

// ---- Visits ----
function Visits() {
  const {data, error, reload} = useRecord('/farmer/visits')
  const action = useAction(reload)
  const quota = data?.quota
  return <Frame title="Visits" about="Farm visits and reports from your supervisor.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Request a visit">{!quota.planTitle ? <Empty icon={CalendarDays} title="No supervision plan" to="/farmer/supervision/find" action="Find a supervisor">Visits come with a supervision plan.</Empty> : <>
        <p>{quota.planTitle}: {quota.limit} visit{quota.limit === 1 ? '' : 's'} a month, {quota.used} used, {quota.remaining} left. Resets {day(quota.resetsOn)}.</p>
        {quota.remaining > 0 && <Form button="Request visit" saving={action.saving} submit={body => action.run('/farmer/visits', 'POST', body, 'Visit requested.')} fields={[
          {name: 'type', label: 'Visit type', type: 'select', required: true, options: [['inspection', 'Inspection'], ['overview', 'Overview']]},
          {name: 'preferredDate', label: 'Preferred date', type: 'date', required: true, min: todayIso()},
          {name: 'message', label: 'What should the supervisor look at?', type: 'textarea', max: 2000}
        ]}/>}
      </>}</Section>
      <Section title="Requests"><Table label="Visit requests" rows={data.requests} empty="No visits requested." columns={[
        ['Date', r => day(r.scheduledDate ?? r.preferredDate)], ['Type', r => r.type], ['Supervisor', r => r.supervisorName],
        ['Status', r => <><Tag value={r.status}/>{r.responseNote && <small>{r.responseNote}</small>}</>],
        ['', r => r.status === 'pending' && <button className="outlined" disabled={action.saving} onClick={() => action.run(`/farmer/visits/${r.id}/cancel`, 'POST', undefined, 'Request cancelled.')}>Cancel</button>]
      ]}/></Section>
      <Section title="Reports">{data.reports.length ? <ul className="rows">{data.reports.map(r => <li key={r.id}><div className="grow"><Report report={r}/></div></li>)}</ul> : <p className="empty">No reports yet.</p>}</Section>
    </>}
  </Frame>
}

export function Report({report: r}) {
  return <><b>{day(r.inspectionDate)} · {r.type}</b>{r.score > 0 && ` · score ${r.score}/100`}<small>{r.supervisorName} for {r.farmerName}</small>
    <dl className="facts">
      <dt>Observations</dt><dd>{r.observations ?? '—'}</dd><dt>Recommendations</dt><dd>{r.recommendations ?? '—'}</dd>
      {r.compliance.length > 0 && <><dt>Compliance</dt><dd>{r.compliance.join(', ')}</dd></>}
      {r.followUpDate && <><dt>Follow up</dt><dd>{day(r.followUpDate)}{r.priority && `, ${r.priority} priority`}</dd></>}
    </dl>
    <Photos base={`/reports/${r.id}/photos`} photos={r.photos}/></>
}

// ---- Finance ----
function download(lines) {
  const cell = v => { const s = String(v ?? ''); return `"${(/^[=+\-@]/.test(s) ? "'" + s : s).replaceAll('"', '""')}"` }
  const csv = [['Date', 'Type', 'Category', 'Description', 'Amount'], ...lines.map(l => [l.date, l.kind, l.category, l.description, l.amount])].map(r => r.map(cell).join(',')).join('\n')
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([csv], {type: 'text/csv'}))
  link.download = 'farm-finance.csv'
  link.click()
  URL.revokeObjectURL(link.href)
}

function Finance() {
  const [range, setRange] = useState('')
  const {data, error, reload} = useRecord('/farmer/finance' + range)
  const action = useAction(reload)
  const [kind, setKind] = useState('expense')
  const [show, setShow] = useState('')
  const [editing, setEditing] = useState(null)
  const lines = (data?.lines ?? []).filter(l => !show || l.kind === show)
  const entryFields = k => [
    {name: 'category', label: 'Category', type: 'select', required: true, options: options(data.categories[k])},
    {name: 'amount', label: 'Amount (₹)', type: 'number', required: true, min: 0.01},
    {name: 'date', label: 'Date', type: 'date', required: true, max: todayIso()},
    {name: 'planId', label: 'Crop', type: 'select', numeric: true, options: data.crops.map(c => [c.planId, c.name])},
    {name: 'description', label: 'Description', max: 300}
  ]
  return <Frame title="Finance" about="Income you record, and expenses including paid wages, stock purchases and supervision.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    <Section title="Period"><Form button="Show" reset={false} submit={async body => { setRange(Object.keys(body).length ? '?' + new URLSearchParams(body) : '') }} fields={[{name: 'from', label: 'From', type: 'date'}, {name: 'to', label: 'To', type: 'date'}]}/></Section>
    {data && <>
      <div className="totals">{[['Income', data.income], ['Expenses', data.expenses], ['Net income', data.net]].map(([label, v]) => <div key={label}><small>{label}</small><strong>{rupees(v)}</strong></div>)}</div>
      <p className="totalsNote">{data.margin !== null && `Margin ${data.margin}%. `}{data.pendingWages.count > 0 && <Link to="/farmer/team/wages">{data.pendingWages.count} wage payment(s) pending: {rupees(data.pendingWages.amount)}</Link>}</p>
      <Section title="Transactions" action={lines.length > 0 && <button type="button" className="outlined" onClick={() => download(lines)}>Export CSV</button>}>
        <div className="formGrid"><label>Type<select value={show} onChange={e => setShow(e.target.value)}><option value="">All</option><option value="income">Income</option><option value="expense">Expense</option></select></label></div>
        {lines.length ? <Table label="Transactions" rows={lines} columns={[
          ['Date', l => day(l.date)], ['Category', l => <>{l.category}<small>{l.description}</small></>],
          ['Amount', l => `${l.kind === 'income' ? '+' : '−'}${rupees(l.amount)}`],
          ['', l => l.source === 'entry' ? <div className="rowActions">
            <button className="outlined" onClick={() => setEditing(l)}>Edit</button>
            <Confirm label="Delete" title="Delete this entry?" text={`${l.category}, ${rupees(l.amount)}`} action={() => action.run('/farmer/finance/entries/' + l.id.split('-')[1], 'DELETE', undefined, 'Deleted.')}/>
          </div> : <small>From {l.source === 'wage' ? 'wages' : l.source}</small>]
        ]}/> : <Empty icon={Wallet} title="No transactions">Record income or an expense below.</Empty>}
      </Section>
      {editing && <Section title="Edit entry" action={<button type="button" className="outlined" onClick={() => setEditing(null)}>Close</button>}>
        <Form key={editing.id} button="Save changes" reset={false} initial={editing} saving={action.saving} fields={entryFields(editing.kind)}
          submit={async body => { const done = await action.run('/farmer/finance/entries/' + editing.id.split('-')[1], 'PUT', {...body, kind: editing.kind}, 'Saved.'); if (done !== undefined) setEditing(null); return done }}/>
      </Section>}
      <Section title="Record income or expense">
        <div className="formGrid"><label>Type<select value={kind} onChange={e => setKind(e.target.value)}><option value="expense">Expense</option><option value="income">Income</option></select></label></div>
        <Form key={kind} button={'Add ' + kind} saving={action.saving} initial={{date: todayIso()}} fields={entryFields(kind)} submit={body => action.run('/farmer/finance/entries', 'POST', {...body, kind}, 'Recorded.')}/>
      </Section>
      <Section title="By category"><Table label="By category" rows={[...data.incomeByCategory.map(c => ({...c, type: 'Income'})), ...data.expensesByCategory.map(c => ({...c, type: 'Expense'}))]} empty="Nothing recorded." columns={[['Type', r => r.type], ['Category', r => r.name], ['Amount', r => rupees(r.amount)]]}/></Section>
      <Section title="By month"><Table label="By month" rows={data.months} empty="Nothing recorded." columns={[['Month', r => r.month], ['Income', r => rupees(r.income)], ['Expenses', r => rupees(r.expenses)], ['Net', r => rupees(r.net)]]}/></Section>
      <Section title="By crop"><Table label="By crop" rows={data.crops} empty="No crop plans." columns={[['Crop', r => r.name], ['Income', r => rupees(r.income)], ['Expenses', r => rupees(r.expenses)]]}/></Section>
    </>}
  </Frame>
}

export const workRoutes = [
  ['/farmer/tasks', <Tasks/>], ['/farmer/tasks/issues', <Issues tabs={taskTabs}/>], ['/farmer/tasks/:taskId', <Task/>],
  ['/farmer/inventory', <Inventory key="all"/>], ['/farmer/inventory/fertilizers', <Inventory key="f" type="fertilizer"/>], ['/farmer/inventory/pesticides', <Inventory key="p" type="pesticide"/>],
  ['/farmer/inventory/new', <Item key="new"/>], ['/farmer/inventory/:resourceId/edit', <Item key="edit"/>],
  ['/farmer/visits', <Visits/>], ['/farmer/visits/request', <Visits/>], ['/farmer/finance', <Finance/>]
].map(([path, element]) => <Route key={path} path={path} element={element}/>)
