// The worker's day: tasks, attendance, leave, pay, farm requests.
import React, {useState} from 'react'
import {useSelector} from 'react-redux'
import {Link, Route} from 'react-router-dom'
import {ClipboardList, Mailbox, Wallet} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Issues} from './issues'
import {ownAssignment} from './rules'
import {Confirm, Form, Frame, Loading, Outcome, Section, Slip, Table, Tag, attendanceColumns, day, locate, options, rupees, time, todayIso, useAction, useRecord} from './shared'

const noJob = <Empty icon={Mailbox} title="You are not on a farm yet" to="/worker/find-farmer" action="Find a farmer">Accept an invitation or apply to a farm.</Empty>

function TaskRow({task: t, action}) {
  const [progress, setProgress] = useState(t.progress)
  const [note, setNote] = useState('')
  const [located, setLocated] = useState('')
  const user = useSelector(s => s.auth.user)
  const me = ownAssignment(t, user.id)
  const post = (path, body, message) => action.run(`/worker/tasks/${t.id}/${path}`, 'POST', body, message)
  async function start() {
    const {location} = await locate()
    if (!location) return setLocated('Location access is required to record where this task starts.')
    setLocated(''); post('start', {location}, 'Task started.')
  }
  return <li><div className="grow">
    <b>{t.title}</b> <Tag value={t.status}/>
    <small>{t.cropName} · {t.farmerName} · due {day(t.deadline)} · {t.priority} priority · {t.estimatedHours} h{t.location && ` · ${t.location}`}{t.equipment && ` · ${t.equipment}`}{t.tip > 0 && ` · tip ${rupees(t.tip)}`}</small>
    {t.description && <p>{t.description}</p>}
    {t.reviewNote && <p className="advisory">Farmer: {t.reviewNote}</p>}
    {t.hold && <p className="advisory">On hold until the issue “{t.hold.title}” is resolved and you confirm it. <Link to="/worker/issues">Open issues</Link></p>}
    {me?.response === 'awaiting' && <div className="rowActions"><span>Answer by {time(me.respondBy)}</span>
      <button className="outlined" disabled={action.saving} onClick={() => post('answer', {accept: true}, 'Task accepted.')}>Accept</button>
      <button className="outlined" disabled={action.saving} onClick={() => post('answer', {accept: false}, 'Task declined.')}>Decline</button></div>}
    {me?.response === 'accepted' && !t.hold && t.status === 'pending' && <div className="rowActions"><button className="outlined" disabled={action.saving} onClick={start}>Start task</button></div>}
    {located && <p className="formError" role="alert">{located}</p>}
    {me?.response === 'accepted' && !t.hold && t.status === 'in_progress' && <div className="rowActions">
      <label>Progress {progress}%<input type="range" min="0" max="100" step="10" value={progress} onChange={e => setProgress(Number(e.target.value))}/></label>
      <button className="outlined" disabled={action.saving} onClick={() => post('progress', {progress}, 'Progress saved.')}>Save progress</button>
      {progress === 100 && <><label>Note for the farmer<input value={note} onChange={e => setNote(e.target.value)} maxLength="1000"/></label>
        <button className="outlined" disabled={action.saving} onClick={() => post('progress', {progress: 100, submit: true, note: note || undefined}, 'Sent for checking.')}>Mark done</button></>}
    </div>}
  </div></li>
}

function Schedule() {
  const {data, error, reload} = useRecord('/worker/tasks')
  const action = useAction(reload)
  const live = (data?.tasks ?? []).filter(t => ['pending', 'in_progress', 'pending_review'].includes(t.status)).sort((a, b) => a.deadline.localeCompare(b.deadline))
  const past = (data?.tasks ?? []).filter(t => !live.includes(t))
  return <Frame title="Schedule" about="Your tasks, earliest first.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <>
      {data.board.length > 0 && <Section title="Open to take"><ul className="rows">{data.board.map(t => <li key={t.id}><span className="grow"><b>{t.title}</b><small>Due {day(t.deadline)} · {t.estimatedHours} h{t.tip > 0 && ` · tip ${rupees(t.tip)}`}</small></span>
        <button className="outlined" disabled={action.saving} onClick={() => action.run(`/worker/tasks/${t.id}/claim`, 'POST', undefined, 'The task is yours.')}>Take task</button></li>)}</ul></Section>}
      <Section title="Current">{live.length ? <ul className="rows">{live.map(t => <TaskRow key={t.id + t.status} task={t} action={action}/>)}</ul> : <Empty icon={ClipboardList} title="No tasks">Assigned work appears here.</Empty>}</Section>
      {past.length > 0 && <Section title="History"><Table label="Task history" rows={past} columns={[['Task', t => t.title], ['Due', t => day(t.deadline)], ['Status', t => <Tag value={t.status}/>]]}/></Section>}
    </>}
  </Frame>
}

export function CheckInPanel() {
  const job = useRecord('/worker/employment').data
  const {data, error, reload} = useRecord('/worker/attendance')
  const action = useAction(reload, 60000)
  const [locating, setLocating] = useState(false)
  const open = data?.records.find(r => r.date === data.today && ['pending_checkin', 'present'].includes(r.status))
  async function checkIn() {
    setLocating(true)
    const position = await locate()
    setLocating(false)
    action.run('/worker/attendance/check-in', 'POST', position, 'Checked in. Your farmer will approve it.')
  }
  return <Section title="Today">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {job && !job.job ? noJob : data && <>
      <p>{!open ? 'You are not checked in.' : open.status === 'pending_checkin' ? `Checked in at ${time(open.checkIn)}, waiting for approval.` : `Working since ${time(open.checkIn)}.`}</p>
      {!open && <div className="actions"><button className="primary" disabled={locating || action.saving} onClick={checkIn}>{locating ? 'Getting location…' : 'Check in'}</button></div>}
      {open?.status === 'present' && <div className="actions"><button className="primary" disabled={action.saving} onClick={() => action.run('/worker/attendance/check-out', 'POST', undefined, 'Checked out. Your farmer will approve the day.')}>Check out</button></div>}
    </>}
  </Section>
}

function Attendance() {
  const {data, error, reload} = useRecord('/worker/attendance')
  return <Frame title="Attendance" about="Your location is read only when you press check in.">
    <CheckInPanel/>
    <Loading data={data} error={error} retry={reload}/>
    {data && <Section title="History"><Table label="Attendance history" rows={data.records} empty="No attendance yet." columns={attendanceColumns}/></Section>}
  </Frame>
}

function Leave() {
  const job = useRecord('/worker/employment').data
  const {data, error, reload} = useRecord('/worker/leave')
  const action = useAction(reload)
  const tomorrow = new Date(Date.parse(todayIso()) + 86_400_000).toISOString().slice(0, 10)
  return <Frame title="Leave" about="Ask from tomorrow, up to 60 days ahead.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    <Section title="Apply">{job && !job.job ? noJob : <Form button="Apply for leave" saving={action.saving} submit={body => action.run('/worker/leave', 'POST', body, 'Leave requested.')} fields={[
      {name: 'type', label: 'Type', type: 'select', required: true, options: options(['sick', 'casual', 'annual', 'emergency'])},
      {name: 'startDate', label: 'From', type: 'date', required: true, min: tomorrow}, {name: 'endDate', label: 'To', type: 'date', required: true, min: tomorrow},
      {name: 'reason', label: 'Reason', type: 'textarea', required: true, min: 10, max: 500}
    ]}/>}</Section>
    {data && <Section title="Requests"><Table label="Leave requests" rows={data} empty="No leave requests." columns={[
      ['Dates', l => `${day(l.startDate)} – ${day(l.endDate)}`], ['Type', l => l.type], ['Reason', l => l.reason], ['Status', l => <Tag value={l.status}/>],
      ['', l => l.status === 'pending' && <button className="outlined" disabled={action.saving} onClick={() => action.run(`/worker/leave/${l.id}/cancel`, 'POST', undefined, 'Withdrawn.')}>Withdraw</button>]
    ]}/></Section>}
  </Frame>
}

function Earnings() {
  const {data, error, reload} = useRecord('/worker/earnings')
  return <Frame title="Wages" about="What you have been paid and what is waiting.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <div className="totals">{[['Paid', data.paid], ['Pending', data.pending]].map(([label, v]) => <div key={label}><small>{label}</small><strong>{rupees(v)}</strong></div>)}</div>
      <Section title="Payments">{data.payments.length ? <ul className="rows">{data.payments.map(p => <li key={p.id}><div className="grow">
        <b>{rupees(p.paidAmount ?? p.amount)}</b> from {p.farmerName} <Tag value={p.status}/>{p.status === 'pending' && p.paidAmount > 0 && <small>{rupees(p.outstanding)} still due</small>}<small>{day(p.periodStart)} – {day(p.periodEnd)}</small><Slip payment={p}/></div></li>)}</ul>
        : <Empty icon={Wallet} title="No payments yet">Approved days and tasks are paid by your farmer.</Empty>}</Section>
    </>}
  </Frame>
}

function Farm() {
  const {data, error, reload} = useRecord('/worker/employment')
  const action = useAction(reload)
  const [reason, setReason] = useState('')
  const open = (data?.requests ?? []).filter(r => r.status === 'pending')
  const answer = (id, decision) => action.run(`/worker/requests/${id}/respond`, 'POST', {decision}, decision === 'accept' ? 'You joined the farm.' : 'Invitation declined.')
  return <Frame title="Requests" about="Invitations, your applications and your employment.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Current farm">{data.job ? <>
        <dl className="facts"><dt>Farmer</dt><dd>{data.job.farmer.name} · {data.job.farmer.phone}</dd><dt>Daily wage</dt><dd>{rupees(data.job.dailyWage)}</dd><dt>Since</dt><dd>{day(data.job.startedAt)}</dd></dl>
        <Confirm label="Leave this farm" title="Leave this farm?" text="Your attendance and wage history stay, and what you earned can still be paid." action={() => action.run('/worker/employment/end', 'POST', {reason: reason || undefined}, 'You left the farm.')}>
          <label>Reason<input value={reason} onChange={e => setReason(e.target.value)} maxLength="500"/></label></Confirm>
      </> : noJob}</Section>
      <Section title="Waiting">{open.length ? <ul className="rows">{open.map(r => <li key={r.id}><span className="grow"><b>{r.farmer.name}</b>
        <small>{r.direction === 'invitation' ? `Offers ${rupees(r.dailyWage)} a day` : 'You applied'}{r.message && ` · “${r.message}”`}</small></span>
        {r.direction === 'invitation' ? <div className="rowActions"><button className="outlined" disabled={action.saving || !!data.job} onClick={() => answer(r.id, 'accept')}>Accept</button>
          <button className="outlined" disabled={action.saving} onClick={() => answer(r.id, 'reject')}>Decline</button></div>
          : <button className="outlined" disabled={action.saving} onClick={() => action.run(`/worker/requests/${r.id}/withdraw`, 'POST', undefined, 'Withdrawn.')}>Withdraw</button>}</li>)}</ul>
        : <p className="empty">Nothing is waiting.</p>}</Section>
      {data.former.length > 0 && <Section title="Employment history"><Table label="Employment history" rows={data.former} columns={[
        ['Farmer', j => j.farmer.name], ['Worked', j => `${day(j.startedAt)} – ${day(j.endedAt)}`], ['Daily wage', j => rupees(j.dailyWage)], ['Ended by', j => j.endedBy]]}/></Section>}
    </>}
  </Frame>
}

function Find() {
  const [query, setQuery] = useState('')
  const {data, error, reload} = useRecord('/worker/farms' + query)
  const job = useRecord('/worker/employment')
  const action = useAction(job.reload)
  const waiting = id => job.data?.requests.some(r => r.status === 'pending' && r.farmerId === id)
  return <Frame title="Find a farmer" about="Farms with active supervision, nearest first.">
    <Outcome action={action}/>
    {job.data?.job && <p className="advisory">You work for {job.data.job.farmer.name}. Leave that farm before applying to another.</p>}
    <Section title="Search"><Form button="Search" reset={false} submit={async body => { setQuery(body.search ? '?' + new URLSearchParams(body) : '') }} fields={[{name: 'search', label: 'Farmer, farm or place'}]}/></Section>
    <Loading data={data} error={error} retry={reload}/>
    {data && <Section title="Farms"><Table label="Farms" rows={data} empty="No farm matches." columns={[
      ['Farm', f => <><b>{f.farmName}</b><small>{f.name}</small></>], ['Place', f => `${f.villageTown}, ${f.district}`], ['Distance', f => f.distanceKm === null ? '—' : `${f.distanceKm} km`],
      ['', f => waiting(f.id) ? <Tag value="pending" label="request pending"/> : <button className="outlined" disabled={action.saving || !job.data || !!job.data.job} onClick={() => action.run('/worker/applications', 'POST', {farmerId: f.id}, 'Application sent.')}>Apply</button>]
    ]}/></Section>}
  </Frame>
}

export const workerRoutes = [['schedule', <Schedule/>], ['attendance', <Attendance/>], ['leave', <Leave/>], ['wages', <Earnings/>], ['earnings', <Earnings/>], ['tasks', <Schedule/>],
  ['issues', <Issues/>], ['requests', <Farm/>], ['farm', <Farm/>], ['find-farmer', <Find/>]]
  .map(([path, element]) => <Route key={path} path={'/worker/' + path} element={element}/>)
