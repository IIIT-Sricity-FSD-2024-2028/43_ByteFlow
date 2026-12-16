// The farmer's workers: finding and hiring, attendance, leave and wages.
import React, {useState} from 'react'
import {Link, Route, useParams} from 'react-router-dom'
import {UsersRound} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Confirm, Form, Frame, Loading, Outcome, Section, Slip, Table, Tabs, Tag, WageDetail, WageLines, attendanceColumns, day, locate, options, rupees, useAction, useRecord} from './shared'

const tabs = <Tabs items={[['/farmer/team', 'Workers'], ['/farmer/team/add', 'Find workers'], ['/farmer/team/attendance', 'Attendance'], ['/farmer/team/leave', 'Leave'], ['/farmer/team/wages', 'Wages']]}/>

function Requests({requests, action}) {
  const [wages, setWages] = useState({})
  const open = requests.filter(r => r.status === 'pending')
  return <Table label="Requests" rows={open} empty="No requests are waiting." columns={[
    ['Worker', r => <><b>{r.worker.name}</b><small>{r.worker.phone}</small></>],
    ['Request', r => <>{r.direction === 'application' ? 'Asked to join' : `Invited at ${rupees(r.dailyWage)} a day`}{r.message && <small>“{r.message}”</small>}</>],
    ['Sent', r => day(r.createdAt)],
    ['', r => r.direction === 'application' ? <div className="rowActions">
      <label>Daily wage<input type="number" min="1" value={wages[r.id] ?? ''} onChange={e => setWages({...wages, [r.id]: e.target.value})}/></label>
      <button className="outlined" disabled={action.saving || !(Number(wages[r.id]) > 0)} onClick={() => action.run(`/farmer/team/requests/${r.id}/respond`, 'POST', {decision: 'accept', dailyWage: Number(wages[r.id])}, 'Worker hired.')}>Accept</button>
      <button className="outlined" disabled={action.saving} onClick={() => action.run(`/farmer/team/requests/${r.id}/respond`, 'POST', {decision: 'reject'}, 'Request declined.')}>Decline</button>
    </div> : <button className="outlined" disabled={action.saving} onClick={() => action.run(`/farmer/team/requests/${r.id}/withdraw`, 'POST', undefined, 'Invitation withdrawn.')}>Withdraw</button>]
  ]}/>
}

function Team() {
  const {data, error, reload} = useRecord('/farmer/team')
  const action = useAction(reload)
  return <Frame title="Team" about="Each worker works for one farm at a time." tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title={`Workers (${data.staff.length})`} action={<Link to="/farmer/team/add">Add a worker</Link>}>
        {data.staff.length ? <Table label="Workers" rows={data.staff} columns={[
          ['Name', w => <><Link to={'/farmer/team/' + w.workerId}>{w.worker.name}</Link><small>{w.worker.phone}</small></>],
          ['Skills', w => w.profile?.skills?.join(', ') || '—'],
          ['Daily wage', w => rupees(w.dailyWage)],
          ['Since', w => day(w.startedAt)],
          ['Today', w => w.checkedIn ? <Tag value="present" label="checked in"/> : <span>Not checked in</span>]
        ]}/> : <Empty icon={UsersRound} title="No workers yet" to="/farmer/team/add" action="Find workers">Invite a worker or wait for applications.</Empty>}
      </Section>
      <Section title="Requests"><Requests requests={data.requests} action={action}/></Section>
      {data.former.length > 0 && <Section title="Former workers"><Table label="Former workers" rows={data.former} columns={[
        ['Name', w => <Link to={'/farmer/team/' + w.workerId}>{w.worker.name}</Link>],
        ['Worked', w => `${day(w.startedAt)} – ${day(w.endedAt)}`],
        ['Ended by', w => <>{w.endedBy}{w.endReason && <small>{w.endReason}</small>}</>]
      ]}/></Section>}
    </>}
  </Frame>
}

function Add() {
  const [query, setQuery] = useState('')
  const found = useRecord('/farmer/team/search' + query)
  const action = useAction(found.reload)
  const [wage, setWage] = useState('')
  const invite = body => action.run('/farmer/team/invitations', 'POST', body, 'Invitation sent.')
  return <Frame title="Find workers" about="Workers with a complete profile who are not employed." tabs={tabs}>
    <Outcome action={action}/>
    <Section title="Search"><Form button="Search" reset={false} submit={async body => { setQuery('?' + new URLSearchParams(body)) }} fields={[
      {name: 'search', label: 'Name or place'}, {name: 'skill', label: 'Skill'},
      {name: 'availability', label: 'Availability', type: 'select', hint: 'Any', options: options(['Full-time', 'Part-time', 'Seasonal'])},
      {name: 'maxKm', label: 'Within (km)', type: 'number', min: 1, step: '1'}
    ]}/></Section>
    <Loading data={found.data} error={found.error} retry={found.reload}/>
    {found.data && <Section title="Available workers">
      <div className="formGrid"><label>Daily wage to offer (₹)<input type="number" min="1" value={wage} onChange={e => setWage(e.target.value)}/></label></div>
      <Table label="Available workers" rows={found.data} empty="No available worker matches." columns={[
        ['Name', w => <><b>{w.name}</b><small>{w.villageTown}, {w.district}{w.distanceKm !== null && ` · ${w.distanceKm} km`}</small></>],
        ['Skills', w => w.skills?.join(', ')],
        ['Experience', w => `${w.experienceYears} yr · ${w.availability}${w.rating ? ` · rated ${w.rating}/10` : ''}`],
        ['', w => w.requested ? <Tag value="pending" label="request pending"/> : <button className="outlined" disabled={action.saving || !(Number(wage) > 0)} onClick={() => invite({workerId: w.id, dailyWage: Number(wage)})}>Invite</button>]
      ]}/></Section>}
    <Section title="Invite someone you know"><Form button="Send invitation" saving={action.saving} submit={invite} fields={[
      {name: 'identifier', label: 'Worker’s email or phone', required: true}, {name: 'dailyWage', label: 'Daily wage (₹)', type: 'number', required: true, min: 1},
      {name: 'message', label: 'Message', max: 500}
    ]}/></Section>
  </Frame>
}

function Worker() {
  const {workerId} = useParams()
  const {data, error, reload} = useRecord('/farmer/team')
  const attendance = useRecord('/farmer/attendance?workerId=' + workerId).data
  const action = useAction(reload)
  const [reason, setReason] = useState('')
  const spells = data ? [...data.staff, ...data.former].filter(w => String(w.workerId) === workerId) : []
  const current = data?.staff.find(w => String(w.workerId) === workerId)
  const name = spells[0]?.worker.name
  return <Frame title={name ?? 'Worker'} tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && !spells.length && <Empty icon={UsersRound} title="Not on your farm" to="/farmer/team" action="Back to team">This worker has not worked for you.</Empty>}
    {current && <Section title="Current employment">
      <dl className="facts"><dt>Phone</dt><dd>{current.worker.phone}</dd><dt>Skills</dt><dd>{current.profile?.skills?.join(', ')}</dd><dt>Daily wage</dt><dd>{rupees(current.dailyWage)}</dd><dt>Since</dt><dd>{day(current.startedAt)}</dd></dl>
      <Form key={current.dailyWage} button="Change wage" reset={false} initial={{dailyWage: current.dailyWage}} saving={action.saving} submit={body => action.run(`/farmer/team/workers/${workerId}/wage`, 'PUT', body, 'Wage updated.')} fields={[{name: 'dailyWage', label: 'Daily wage (₹)', type: 'number', required: true, min: 1}]}/>
      <Confirm label="End employment" title="End this employment?" text="Unfinished tasks come back to you. Attendance, wages and history are kept and can still be paid."
        action={() => action.run(`/farmer/team/workers/${workerId}/end`, 'POST', {reason: reason || undefined}, 'Employment ended.')}>
        <label>Reason<input value={reason} onChange={e => setReason(e.target.value)} maxLength="500"/></label></Confirm>
    </Section>}
    {spells.length > 0 && <Section title="Employment history"><ul className="notes">{spells.flatMap(s => s.events).map(e => <li key={e.id}>{day(e.createdAt)}: {e.action.replace('_', ' ')}{e.detail && `, ${e.detail}`}</li>)}</ul></Section>}
    {spells.length > 0 && attendance && <Section title="Attendance"><Table label="Attendance" rows={attendance} empty="No attendance yet." columns={attendanceColumns}/></Section>}
  </Frame>
}

function Attendance() {
  const team = useRecord('/farmer/team')
  const {data, error, reload} = useRecord('/farmer/attendance')
  const action = useAction(() => { reload(); team.reload() })
  const [captured, setCaptured] = useState(null)
  const point = team.data?.attendancePoint
  const decide = (id, decision) => action.run(`/farmer/attendance/${id}/decision`, 'POST', {decision}, decision === 'approve' ? 'Approved.' : 'Rejected.')
  const start = captured ?? point ?? team.data?.farmPlace ?? {}
  return <Frame title="Attendance" about="Approve each check-in and check-out. Approved days count towards wages." tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <Section title="Records"><Table label="Attendance" rows={data} empty="No attendance yet." columns={[
      ['Worker', r => <b>{r.workerName}</b>], ...attendanceColumns,
      ['', r => r.status.startsWith('pending') && <div className="rowActions">
        <button className="outlined" disabled={action.saving} onClick={() => decide(r.id, 'approve')}>Approve</button>
        <button className="outlined" disabled={action.saving} onClick={() => decide(r.id, 'reject')}>Reject</button></div>]
    ]}/></Section>}
    {team.data && <Section title="Attendance location">
      <p>{point ? `Check-ins are compared with ${point.latitude}, ${point.longitude}, within ${point.radiusMeters} m.` : 'Not set. Check-ins are recorded without location verification.'}</p>
      <button type="button" className="outlined" onClick={async () => { const {location} = await locate(); setCaptured(location ? {latitude: Number(location.latitude.toFixed(6)), longitude: Number(location.longitude.toFixed(6)), radiusMeters: point?.radiusMeters} : null) }}>Use where I am now</button>
      <Form key={JSON.stringify(start)} button="Save location" reset={false} saving={action.saving} initial={{radiusMeters: 200, ...start}} submit={body => action.run('/farmer/attendance-point', 'PUT', body, 'Location saved.')} fields={[
        {name: 'latitude', label: 'Latitude', type: 'number', step: 'any', required: true, min: -90, max: 90},
        {name: 'longitude', label: 'Longitude', type: 'number', step: 'any', required: true, min: -180, max: 180},
        {name: 'radiusMeters', label: 'Radius (metres)', type: 'number', step: '1', required: true, min: 25, max: 5000}
      ]}/>
    </Section>}
  </Frame>
}

function Leave() {
  const {data, error, reload} = useRecord('/farmer/leave')
  const action = useAction(reload)
  const decide = (id, decision) => action.run(`/farmer/leave/${id}/decision`, 'POST', {decision}, decision === 'approve' ? 'Leave approved.' : 'Leave rejected.')
  return <Frame title="Leave" tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <Section title="Leave requests"><Table label="Leave requests" rows={data} empty="No leave requests." columns={[
      ['Worker', l => <b>{l.workerName}</b>], ['Type', l => l.type], ['Dates', l => `${day(l.startDate)} – ${day(l.endDate)} (${l.days} day${l.days > 1 ? 's' : ''})`],
      ['Reason', l => l.reason], ['Status', l => <Tag value={l.status}/>],
      ['', l => l.status === 'pending' && <div className="rowActions">
        <button className="outlined" disabled={action.saving} onClick={() => decide(l.id, 'approve')}>Approve</button>
        <button className="outlined" disabled={action.saving} onClick={() => decide(l.id, 'reject')}>Reject</button></div>]
    ]}/></Section>}
  </Frame>
}

function Wages() {
  const team = useRecord('/farmer/team').data
  const {data, error, reload} = useRecord('/farmer/wages')
  const action = useAction(reload)
  const preview = useAction()
  const [calc, setCalc] = useState(null)
  const [period, setPeriod] = useState({})
  const people = team ? [...team.staff, ...team.former] : []
  async function calculate(body) {
    setPeriod(body)
    const result = await preview.run('/farmer/wages/preview', 'POST', body, '')
    setCalc(result ?? null)
    return result
  }
  async function record(body) {
    const adjustments = body.adjustment ? [{amount: body.adjustment, reason: body.adjustmentReason ?? ''}] : undefined
    const done = await action.run('/farmer/wages', 'POST', {...period, adjustments, notes: body.notes}, 'Payment recorded as pending.')
    if (done !== undefined) setCalc(null)
    return done
  }
  return <Frame title="Wages" about="A day is 8 hours. Approved attendance earns 90% of the hourly rate; approved task hours add 10%, up to the hours attended, plus tips. Where a rule is recorded for your state, its minimum wage and overtime rate apply." tabs={tabs}>
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    <Section title="Calculate wages">
      {!team ? <p role="status">Loading…</p> : people.length ? <Form button="Calculate" reset={false} saving={preview.saving} submit={calculate} fields={[
        {name: 'employmentId', label: 'Worker', type: 'select', numeric: true, required: true, options: people.map(w => [w.id, w.worker.name + (w.endedAt ? ' (former)' : '')])},
        {name: 'from', label: 'From', type: 'date'}, {name: 'to', label: 'To', type: 'date'}
      ]}/> : <p className="empty">Hire a worker first.</p>}
      {preview.error && <p className="formError" role="alert">{preview.error}</p>}
      {calc && <>
        <dl className="facts"><dt>Worker</dt><dd>{calc.worker.name}</dd><dt>Attended</dt><dd>{calc.daysAttended} days, {calc.attendedHours} hours</dd>
          <WageLines b={calc}/>
          <dt>Payable</dt><dd><b>{rupees(calc.total)}</b></dd></dl>
        <WageDetail b={calc}/>
        {calc.total > 0 ? <Form button="Record payment" saving={action.saving} submit={record} fields={[
          {name: 'adjustment', label: 'Adjustment (+ or −, ₹)', type: 'number'}, {name: 'adjustmentReason', label: 'Reason for adjustment', max: 200}, {name: 'notes', label: 'Notes', max: 500}
        ]}/> : <p className="advisory">No approved, unpaid attendance or task in this period.</p>}
      </>}
    </Section>
    {data && <Section title="Payments">{data.length ? <ul className="rows">{data.map(p => <li key={p.id}><div className="grow">
      <b>{p.workerName}</b> · {p.status === 'pending' && p.paidAmount > 0 ? `${rupees(p.paidAmount)} of ${rupees(p.amount)} paid, ${rupees(p.outstanding)} outstanding` : rupees(p.paidAmount ?? p.amount)} <Tag value={p.status}/><small>{day(p.periodStart)} – {day(p.periodEnd)}</small>
      <Slip payment={p}/>
      {p.status === 'pending' && <details><summary>Mark as paid</summary>
        <Form button="Confirm payment" saving={action.saving} initial={{paidAmount: p.outstanding}} submit={body => action.run(`/farmer/wages/${p.id}/pay`, 'POST', body, 'Marked as paid.')} fields={[
          {name: 'method', label: 'Method', type: 'select', required: true, options: [['cash', 'Cash'], ['UPI', 'UPI'], ['bank transfer', 'Bank transfer'], ['cheque', 'Cheque']]},
          {name: 'paidAmount', label: 'Amount paid (₹)', type: 'number', required: true, min: 0}, {name: 'reference', label: 'Reference', max: 80}
        ]}/>
        <button type="button" className="outlined" disabled={action.saving} onClick={() => action.run(`/farmer/wages/${p.id}/cancel`, 'POST', undefined, 'Payment cancelled.')}>Cancel this payment</button>
      </details>}
    </div></li>)}</ul> : <p className="empty">No wage payments yet.</p>}</Section>}
  </Frame>
}

export const teamRoutes = [['', <Team/>], ['/add', <Add/>], ['/attendance', <Attendance/>], ['/leave', <Leave/>], ['/wages', <Wages/>], ['/:workerId', <Worker/>]]
  .map(([path, element]) => <Route key={'team' + path} path={'/farmer/team' + path} element={element}/>)
