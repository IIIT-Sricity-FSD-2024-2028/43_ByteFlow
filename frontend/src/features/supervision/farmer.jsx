// The farmer's side: finding a supervisor, requesting a plan, paying and managing the agreement.
// The same pages serve a farmer who is still locked out and one with the dashboard open.
import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link, Navigate, NavLink, Route, useLocation, useNavigate, useParams} from 'react-router-dom'
import {Check, UserRoundCheck} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Field} from '../auth/form'
import ChangePassword from '../auth/ChangePassword'
import {restore} from '../auth/authSlice'
import {candidate, discovery, supervision} from '../portal/slices'
import {CERTIFICATIONS, day} from '../supervisor/labels'
import {money} from '../../utils/format'
import PlanCards from './PlanCards'
import {Confirm, History, Loading, Tag} from './shared'
import '../portal/portal.css'
import './supervision.css'

const root = '/farmer/supervision'
const today = () => new Date().toISOString().slice(0, 10)
const isOpen = a => ['pending', 'changes_requested', 'accepted'].includes(a.status)
const qualification = s => [s.program, s.specialization].filter(Boolean).join(', ') || 'Qualification on file'

function Frame({title, about, children}) {
  useEffect(() => { document.title = title + ' · FarmOps' }, [title])
  return <div className="page supervision">
    <h1>{title}</h1>{about && <p className="about">{about}</p>}
    <nav className="tabs" aria-label="Supervision">
      <NavLink end to={root}>Status</NavLink><NavLink to={root + '/find'}>Find a supervisor</NavLink><NavLink to={root + '/my-plans'}>My requests</NavLink>
    </nav>
    {children}
  </div>
}

// Loads the farmer's record and runs changes against it.
function useSupervision() {
  const dispatch = useDispatch()
  const state = useSelector(s => s.supervision)
  const [error, setError] = useState('')
  useEffect(() => { dispatch(supervision.load()) }, [])
  async function run(action) {
    setError('')
    try { return await dispatch(action).unwrap() }
    catch (e) { setError(e.errors?.[0]?.message ?? e.message) }
  }
  const reload = () => dispatch(supervision.load())
  return {...state, error, run, reload, dispatch}
}

const Problem = ({text}) => text ? <p className="formError banner" role="alert">{text}</p> : null

const STAGES = ['profile_incomplete', 'no_supervisor', 'request_pending', 'payment_pending', 'unlocked']
const STEPS = ['Farm profile', 'Choose a supervisor', 'Supervisor accepts', 'Payment', 'Dashboard open']

function Status() {
  const {data, loadError, reload, dispatch} = useSupervision()
  const [password, setPassword] = useState(false)
  const check = () => { reload(); dispatch(restore()) }
  const current = data?.agreements.find(a => a.id === data.currentId) ?? data?.agreements.find(isOpen)
  const waiting = data?.agreements.find(a => isOpen(a) && a.id !== current?.id)
  const last = data?.agreements[0]
  const done = data ? (data.stage === 'unlocked' ? STEPS.length : STAGES.indexOf(data.stage)) : 0
  return <Frame title="Supervision" about="Your dashboard opens once a supervisor accepts your request and the plan is paid for.">
    <Loading data={data} error={loadError} retry={reload}/>
    {data && <>
      <AccessNotice data={data}/>
      {waiting && <p className="notice banner" role="status">{waiting.paid ? `Your renewal with ${waiting.supervisor.name} starts on ${day(waiting.startDate)}.` : `A request to ${waiting.supervisor.name} is open.`} <Link to={root + (waiting.status === 'accepted' && !waiting.paid ? '/payment' : '/my-plans')}>{waiting.status === 'accepted' && !waiting.paid ? 'Pay within 48 hours' : 'View it'}</Link></p>}
      <ol className="progressList">{STEPS.map((step, i) => <li key={step} className={i < done ? 'done' : ''} aria-current={i === done ? 'step' : undefined}>
        <span>{i < done ? <Check size={14}/> : i + 1}</span>{step}</li>)}</ol>
      <section className="panel pageBody">
        {!current && <>
          <h2>Choose a supervisor</h2>
          {last && ['rejected', 'expired'].includes(last.status) && <p className="warning">Your last request to {last.supervisor.name} {last.status === 'expired' ? 'got no answer within seven days.' : `was declined: ${last.reason}`}</p>}
          <p>Pick a verified supervisor near your farm and one of the three plans.</p>
          <p><Link className="primary" to={root + '/find'}>Find a supervisor</Link></p>
        </>}
        {current && <>
          <h2>{current.supervisor.name} <Tag agreement={current}/></h2>
          <p>{current.status === 'pending' ? `They have until ${day(current.expiresAt)} to answer.`
            : current.status === 'changes_requested' ? `They asked for a change: ${current.reason}`
            : current.paid ? 'Your supervision is active.' : `Your request was accepted. Pay by ${new Date(current.expiresAt).toLocaleString('en-IN', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})} to keep the place.`}</p>
          <dl className="facts">
            <dt>Plan</dt><dd>{current.plan.title}, {money(current.price)} for {current.plan.months} months</dd>
            <dt>Visits</dt><dd>{current.plan.visitsPerMonth} a month</dd>
            {current.startDate && <><dt>Dates</dt><dd>{day(current.startDate)} to {day(current.endDate)}</dd></>}
            {current.supervisor.phone && <><dt>Contact</dt><dd>{current.supervisor.phone} · {current.supervisor.email}</dd></>}
          </dl>
          {!current.supervisor.verified && <p className="warning">This supervisor is not currently verified by FarmOps.</p>}
          <div className="actions">
            {current.status === 'accepted' && !current.paid && <Link className="primary" to={root + '/payment'}>Continue to payment</Link>}
            {current.paid && <Link className="outlined" to={`${root}/receipts/${current.payments.find(p => p.status === 'succeeded').id}`}>View receipt</Link>}
            <Link className="outlined" to={root + '/my-plans'}>{current.status === 'changes_requested' ? 'Update the request' : 'Request details'}</Link>
            {!current.paid && <button className="outlined" onClick={check}>Check status</button>}
          </div>
        </>}
      </section>
      {data.stage !== 'unlocked' && <div className="actions">
        <Link className="outlined" to="/farmer/setup">Edit farm profile</Link>
        <button className="outlined" onClick={() => setPassword(!password)} aria-expanded={password}>Change password</button>
        <Link className="outlined" to="/help">Help & support</Link>
      </div>}
      {password && <section className="panel pageBody"><ChangePassword/></section>}
    </>}
  </Frame>
}

function Find() {
  const dispatch = useDispatch()
  const saved = useLocation().state?.saved
  const {data, loadError} = useSelector(s => s.discovery)
  const [search, setSearch] = useState('')
  const [years, setYears] = useState(0)
  const [sort, setSort] = useState('distance')
  const load = () => dispatch(discovery.load())
  useEffect(() => { load() }, [])
  const query = search.trim().toLowerCase()
  const shown = (data?.supervisors ?? [])
    .filter(s => (s.experienceYears ?? 0) >= years)
    .filter(s => !query || [s.name, s.program, s.specialization, s.institution, s.skills, s.locality, ...s.plans.flatMap(p => [p.title, ...p.services, ...p.targetCrops])]
      .filter(Boolean).join(' ').toLowerCase().includes(query))
  // The server already orders by distance.
  if (sort === 'experience') shown.sort((a, b) => (b.experienceYears ?? 0) - (a.experienceYears ?? 0))
  return <Frame title="Find a supervisor" about={data && `Verified supervisors within ${data.radiusKm} km of your farm.`}>
    {saved && <p className="notice banner" role="status">Your farm profile is saved.</p>}
    <Loading data={data} error={loadError} retry={load}/>
    {data && (data.supervisors.length ? <>
      <div className="filters">
        <Field name="search" label="Search" type="search" placeholder="Name, qualification, crop or service" value={search} onChange={e => setSearch(e.target.value)}/>
        <label>Experience<select value={years} onChange={e => setYears(Number(e.target.value))}><option value="0">Any</option><option value="3">3+ years</option><option value="5">5+ years</option><option value="10">10+ years</option></select></label>
        <label>Sort by<select value={sort} onChange={e => setSort(e.target.value)}><option value="distance">Nearest</option><option value="experience">Most experienced</option></select></label>
      </div>
      <section className="panel">{shown.length ? <ul className="rows">{shown.map(s => {
        const seats = s.plans.reduce((n, p) => n + p.seatsLeft, 0)
        return <li key={s.id}>
          <span className="grow"><b>{s.name}</b><small>{qualification(s)} · {s.experienceYears ?? 0} years’ experience</small><small>{s.locality} · {s.distanceKm} km away</small></span>
          <span className={'tag ' + (seats ? 'good' : 'bad')}>{seats ? `${seats} places open` : 'Fully booked'}</span>
          <Link className="outlined" to={`${root}/find/${s.id}`} aria-label={'View profile of ' + s.name}>View profile</Link>
        </li>
      })}</ul> : <p className="placeholder">No supervisor matches those filters.</p>}</section>
    </> : <section className="panel pageBody">
      <p>No verified supervisor is within {data.radiusKm} km of your farm yet.</p>
      <p>Check that your farm’s position is right, or look again later.</p>
      <p><Link className="outlined" to="/farmer/setup">Check farm location</Link></p>
    </section>)}
  </Frame>
}

function Profile() {
  const {id} = useParams()
  const navigate = useNavigate()
  const found = useSelector(s => s.candidate)
  const mine = useSupervision()
  const [plan, setPlan] = useState('')
  const load = () => mine.dispatch(candidate.load(id))
  useEffect(() => { load() }, [id])
  const s = found.data?.id === Number(id) ? found.data : null
  const current = mine.data?.agreements.find(isOpen)
  const blocked = current?.status === 'accepted' && !mine.data?.canRenew ? 'You already have an active agreement. Renewal opens 30 days before it ends.'
    : mine.data?.agreements.some(a => isOpen(a) && a.supervisorId === Number(id) && a.planCode === plan) ? 'You already have an open request for this plan.' : ''
  async function submit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const body = {supervisorId: s.id, planCode: plan, notes: form.get('notes'), startDate: form.get('startDate') || undefined}
    if (await mine.run(supervision.request(body))) { mine.dispatch(restore()); navigate(root) }
  }
  return <Frame title={s?.name ?? 'Supervisor'} about={s && `${s.locality} · ${s.distanceKm} km from your farm`}>
    <Loading data={s} error={found.loadError} retry={load}/>
    {s && <>
      <section className="panel pageBody">
        <dl className="facts">
          <dt>Qualification</dt><dd>{[s.degreeLevel, qualification(s)].filter(Boolean).join(' · ')}</dd>
          <dt>Institution</dt><dd>{s.institution ?? '—'}</dd>
          <dt>Experience</dt><dd>{s.experienceYears ?? 0} years</dd>
          <dt>Skills</dt><dd>{s.skills || '—'}</dd>
          <dt>Certifications</dt><dd>{s.certifications.length ? s.certifications.map(c => `${CERTIFICATIONS.find(t => t[0] === c.type)?.[1] ?? c.type} (${c.issuer})`).join(', ') : '—'}</dd>
          <dt>Rating</dt><dd>{s.rating ? `${s.rating.average} out of 10 from ${s.rating.total} visit rating(s)` : 'Not rated yet'}</dd>
        </dl>
      </section>
      <form className="panel pageBody setupForm" onSubmit={submit}>
        <h2>Compare plans</h2>
        <PlanCards plans={s.plans} value={plan} onChange={setPlan}/>
        <div className="field"><label htmlFor="notes">Message to the supervisor (optional)</label><textarea id="notes" name="notes" rows="3" maxLength="1000"/></div>
        <Field name="startDate" label="Preferred start date (optional)" type="date" min={today()}/>
        <p className="hint">You pay only if the supervisor accepts. They have seven days to answer.</p>
        {blocked && <p className="warning">{blocked}</p>}
        <Problem text={mine.error}/>
        <div className="setupActions"><button className="primary" disabled={!plan || Boolean(blocked) || mine.saving}>Send request</button></div>
      </form>
    </>}
  </Frame>
}

function Request({agreement: a, mine}) {
  const cancelling = a.status === 'accepted' ? 'Cancel agreement' : 'Withdraw request'
  const refund = a.paid && a.refundable
  async function resubmit(event) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    await mine.run(supervision.resubmit({id: a.id, notes: form.get('notes'), startDate: form.get('startDate') || undefined}))
  }
  return <section className="panel pageBody">
    <h2>{a.supervisor.name} <Tag agreement={a}/></h2>
    <p>{a.plan.title} · {money(a.price)} for {a.plan.months} months · sent {day(a.createdAt)}{a.startDate && ` · ${day(a.startDate)} to ${day(a.endDate)}`}</p>
    {a.notes && <p className="hint">Your message: {a.notes}</p>}
    {a.reason && <p className="warning">{a.reason}</p>}
    {a.status === 'changes_requested' && <form className="setupForm" onSubmit={resubmit}>
      <div className="field"><label htmlFor={'notes' + a.id}>Your updated message</label><textarea id={'notes' + a.id} name="notes" rows="3" maxLength="1000" defaultValue={a.notes ?? ''}/></div>
      <Field name="startDate" label="Preferred start date (optional)" type="date" min={today()}/>
      <button className="primary" disabled={mine.saving}>Send again</button>
    </form>}
    <div className="actions">
      {a.status === 'accepted' && !a.paid && <Link className="primary" to={root + '/payment'}>Pay now</Link>}
      {a.payments.filter(p => p.status === 'succeeded').map(p => <Link key={p.id} className="outlined" to={`${root}/receipts/${p.id}`}>Receipt {p.receiptNumber}</Link>)}
      {a.status === 'expired' && <button className="outlined" disabled={mine.saving} onClick={() => mine.run(supervision.again(a.id))}>Request again</button>}
      {isOpen(a) && <Confirm label={cancelling} title={cancelling} disabled={mine.saving}
        text={refund ? `This ends your ${a.plan.title} plan with ${a.supervisor.name} now. ${money(refund.amount)} is refunded for ${refund.months} month(s) not yet started (demonstration; no money moves).${a.followsId ? '' : ' Without another paid plan your farm becomes read-only.'}` : `This ends your ${a.plan.title} request with ${a.supervisor.name}.`}
        action={async () => { await mine.run(supervision.cancel({id: a.id})); mine.dispatch(restore()) }}/>}
    </div>
    {a.refund && <p className="notice">{money(a.refund.amount)} refunded for {a.refund.months} unused month(s) on {day(a.refund.createdAt)}. Reference {a.refund.reference}.</p>}
    <History events={a.events}/>
  </section>
}

function MyPlans() {
  const mine = useSupervision()
  return <Frame title="My requests" about="Every request and agreement, with what happened to it.">
    <Loading data={mine.data} error={mine.loadError} retry={mine.reload}/>
    <Problem text={mine.error}/>
    {mine.data?.agreements.map(a => <Request key={a.id} agreement={a} mine={mine}/>)}
    {mine.data && !mine.data.agreements.length && <section className="panel pageBody"><p>You haven’t sent a request yet.</p><p><Link className="outlined" to={root + '/find'}>Find a supervisor</Link></p></section>}
  </Frame>
}

function Payment() {
  const mine = useSupervision()
  const navigate = useNavigate()
  const [attempt, setAttempt] = useState(null)
  const [result, setResult] = useState('')
  const a = mine.data?.agreements.find(x => x.status === 'accepted' && !x.paid)
  async function open() {
    setResult('')
    const opened = await mine.run(supervision.pay(a.id))
    if (opened) setAttempt(opened.paymentId)
  }
  async function finish(outcome) {
    if (!await mine.run(supervision.complete({paymentId: attempt, outcome}))) return
    setAttempt(null)
    if (outcome !== 'success') return setResult(outcome === 'failed' ? 'The simulated payment failed. Nothing was charged. You can try again.' : 'Payment cancelled. You can start again when you’re ready.')
    navigate(`${root}/receipts/${attempt}`)
    mine.dispatch(restore())
  }
  return <Frame title="Payment">
    <Loading data={mine.data} error={mine.loadError} retry={mine.reload}/>
    {mine.data && !a && <section className="panel pageBody"><p>There is nothing to pay right now. Payment opens after a supervisor accepts your request.</p><p><Link className="outlined" to={root}>Back to status</Link></p></section>}
    {a && <section className="panel pageBody">
      <p className="demo"><b>Demonstration payment system.</b> No money moves, and FarmOps asks for no card, UPI or bank details.</p>
      <dl className="facts">
        <dt>Supervisor</dt><dd>{a.supervisor.name}</dd>
        <dt>Plan</dt><dd>{a.plan.title} · {a.plan.frequency}</dd>
        <dt>Period</dt><dd>{day(a.startDate)} to {day(a.endDate)}</dd>
        <dt>Amount</dt><dd><strong>{money(a.price)}</strong></dd>
      </dl>
      {!mine.data.paymentsEnabled && <p className="warning">Demonstration payments are not enabled on this server.</p>}
      {result && <p className="formError banner" role="status">{result}</p>}
      <Problem text={mine.error}/>
      {attempt === null
        ? <div className="actions"><button className="primary" onClick={open} disabled={mine.saving || !mine.data.paymentsEnabled}>Open demo gateway</button></div>
        : <div className="gateway"><h2>Demo gateway</h2><p className="hint">Choose how this test payment of {money(a.price)} should end.</p>
          <div className="actions">
            <button className="primary" disabled={mine.saving} onClick={() => finish('success')}>Simulate success</button>
            <button className="outlined" disabled={mine.saving} onClick={() => finish('failed')}>Simulate failure</button>
            <button className="outlined" disabled={mine.saving} onClick={() => finish('cancelled')}>Cancel payment</button>
          </div></div>}
    </section>}
  </Frame>
}

function Receipt() {
  const {paymentId} = useParams()
  const {data, loadError, reload} = useSupervision()
  const a = data?.agreements.find(x => x.payments.some(p => p.id === Number(paymentId)))
  const p = a?.payments.find(x => x.id === Number(paymentId))
  return <Frame title="Receipt">
    <Loading data={data} error={loadError} retry={reload}/>
    {data && p?.status !== 'succeeded' && <p>No receipt was found.</p>}
    {p?.status === 'succeeded' && <section className="panel pageBody">
      <p className="demo"><b>Demonstration receipt.</b> No money was paid.</p>
      <dl className="facts">
        <dt>Receipt</dt><dd>{p.receiptNumber}</dd>
        <dt>Reference</dt><dd>{p.reference}</dd>
        <dt>Date</dt><dd>{day(p.completedAt)}</dd>
        <dt>Supervisor</dt><dd>{a.supervisor.name}</dd>
        <dt>Plan</dt><dd>{a.plan.title}, {day(a.startDate)} to {day(a.endDate)}</dd>
        <dt>Amount</dt><dd><strong>{money(p.amount)}</strong></dd>
      </dl>
      <div className="actions">
        <button className="outlined" onClick={() => window.print()}>Print</button>
        <Link className="primary" to={data.stage === 'unlocked' ? '/farmer' : root}>{data.stage === 'unlocked' ? 'Open dashboard' : 'Back to status'}</Link>
      </div>
    </section>}
  </Frame>
}

// What the subscription allows right now, and the way back to full access.
export function AccessNotice({data}) {
  if (data.access === 'readonly') return <div className="warning banner" role="status">
    <b>Your farm is read-only.</b> Records, wage payments and your account stay available.{data.graceEnds && ` Renewal grace period ends ${day(data.graceEnds)}.`} <Link to={root + '/find'}>Choose a plan</Link>
  </div>
  if (data.supervisorUnavailable) return <div className="warning banner" role="status"><b>Your supervisor is unavailable.</b> Farm work continues; visits and plan reviews are paused. <Link to={root + '/find'}>Choose another supervisor</Link>. Unused months are refunded.</div>
  if (data.canRenew && !data.agreements.some(a => a.followsId && isOpen(a))) return <p className="notice banner" role="status">Your term ends soon. <Link to={root + '/find'}>Renew now</Link>; the new term starts when this one ends.</p>
  return null
}

export const supervisionRoutes = [
  <Route key="status" path={root} element={<Status/>}/>,
  <Route key="find" path={root + '/find'} element={<Find/>}/>,
  <Route key="profile" path={root + '/find/:id'} element={<Profile/>}/>,
  <Route key="plans" path={root + '/my-plans'} element={<MyPlans/>}/>,
  <Route key="subscribe" path={root + '/subscribe'} element={<Navigate replace to={root + '/find'}/>}/>,
  <Route key="payment" path={root + '/payment'} element={<Payment/>}/>,
  <Route key="receipt" path={root + '/receipts/:paymentId'} element={<Receipt/>}/>
]

// The dashboard's summary of the active agreement.
export function SupervisionSummary() {
  const {data, loadError} = useSupervision()
  const a = data?.agreements.find(x => x.id === data.currentId)
  return <section className="panel">
    <div className="panelHead"><h2>Your supervision</h2><Link className="more" to={root}>View details</Link></div>
    {loadError && <p className="formError" role="alert">{loadError}</p>}
    {data && <AccessNotice data={data}/>}
    {a ? <dl className="facts">
      <dt>Supervisor</dt><dd>{a.supervisor.name}{a.supervisor.phone && ' · ' + a.supervisor.phone}</dd>
      <dt>Plan</dt><dd>{a.plan.title}, {money(a.price)} · {a.plan.visitsPerMonth} visit{a.plan.visitsPerMonth > 1 ? 's' : ''} a month</dd>
      <dt>Period</dt><dd>{day(a.startDate)} to {day(a.endDate)}</dd>
    </dl> : data ? <Empty icon={UserRoundCheck} title="No active supervision" to={root + '/find'} action="Find a supervisor"/>
      : !loadError && <p role="status">Loading…</p>}
  </section>
}
