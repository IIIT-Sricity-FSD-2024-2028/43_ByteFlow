// The supervisor's side: answering requests and seeing who is on each plan.
import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link} from 'react-router-dom'
import {PortalPage} from '../portal/pages'
import {inbox} from '../portal/slices'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {Confirm, History, Loading, Tag} from './shared'

export function useInbox() {
  const dispatch = useDispatch()
  const state = useSelector(s => s.inbox)
  const [error, setError] = useState('')
  const reload = () => dispatch(inbox.load())
  useEffect(() => { reload() }, [])
  async function run(body) {
    setError('')
    try { await dispatch(inbox.answer(body)).unwrap() }
    catch (e) { setError(e.errors?.[0]?.message ?? e.message); reload() }
  }
  return {...state, error, run, reload}
}

const isOpen = r => ['pending', 'changes_requested'].includes(r.status)

function Farm({farmer}) {
  return <dl className="facts">
    <dt>Farm</dt><dd>{farmer.location ?? '—'}{farmer.farmArea && ` · ${farmer.farmArea} ${farmer.farmAreaUnit}`}</dd>
    {farmer.soilType && <><dt>Soil</dt><dd>{farmer.soilType}</dd></>}
    {farmer.irrigationSource && <><dt>Water</dt><dd>{farmer.irrigationSource}</dd></>}
    {farmer.phone && <><dt>Contact</dt><dd>{farmer.phone} · {farmer.email}</dd></>}
  </dl>
}

// Declining and asking for changes need a few words.
function Explain({label, title, text, min = 0, action, disabled}) {
  const [reason, setReason] = useState('')
  return <Confirm label={label} title={title} text={text} disabled={disabled} ready={reason.trim().length >= min} action={() => action(reason)}>
    <div className="field"><label htmlFor="reason">{min ? `What should change? (at least ${min} characters)` : 'Reason (optional)'}</label>
      <textarea id="reason" rows="3" maxLength="1000" value={reason} onChange={e => setReason(e.target.value)}/></div>
  </Confirm>
}

function RequestCard({request: r, mine}) {
  const answer = (action, reason) => mine.run({id: r.id, action, reason})
  return <section className="panel pageBody">
    <h2>{r.farmer.name} <Tag agreement={r}/></h2>
    <p>{r.plan.title} · {money(r.price)} for {r.plan.months} months · preferred start {day(r.requestedStartDate)}</p>
    <Farm farmer={r.farmer}/>
    {r.notes && <p>“{r.notes}”</p>}
    {r.status === 'pending' && <>
      <p className="hint">Answer by {day(r.expiresAt)}.</p>
      <div className="actions">
        <Confirm className="primary" label="Accept" title="Accept request" disabled={mine.saving} text={`${r.farmer.name} will take one of your ${r.plan.title} places and be asked to pay.`} action={() => answer('accept')}/>
        <Explain label="Ask for changes" title="Ask for changes" min={10} disabled={mine.saving} text="The farmer can update the request and send it again." action={reason => answer('request-changes', reason)}/>
        <Explain label="Decline" title="Decline request" disabled={mine.saving} text="This ends the request." action={reason => answer('reject', reason)}/>
      </div>
    </>}
    {r.status === 'changes_requested' && <p className="warning">Waiting for the farmer. You asked: {r.reason}</p>}
    <History events={r.events}/>
  </section>
}

export function Requests() {
  const mine = useInbox()
  const open = mine.data?.requests.filter(isOpen) ?? []
  const closed = mine.data?.requests.filter(r => !isOpen(r)) ?? []
  return <PortalPage title="Requests" about="Farmers asking for one of your plans.">
    <Loading data={mine.data} error={mine.loadError} retry={mine.reload}/>
    {mine.error && <p className="formError banner" role="alert">{mine.error}</p>}
    {open.map(r => <RequestCard key={r.id} request={r} mine={mine}/>)}
    {mine.data && !open.length && <section className="panel pageBody"><p>No request is waiting for you.</p></section>}
    {closed.length > 0 && <section className="panel pageBody"><h2>Earlier requests</h2>
      <ul className="rows">{closed.map(r => <li key={r.id}><span className="grow">{r.farmer.name}<small>{r.plan.title} · {day(r.createdAt)}{r.status !== 'accepted' && r.reason && ' · ' + r.reason}</small></span><Tag agreement={r}/></li>)}</ul>
    </section>}
  </PortalPage>
}

export function Plans() {
  const mine = useInbox()
  // Active farmers are paid and in force (the server's definition); accepted but unpaid ones await payment.
  const connected = mine.data?.requests.filter(r => r.active) ?? []
  const awaiting = mine.data?.requests.filter(r => r.status === 'accepted' && !r.paid) ?? []
  const row = r => <li key={r.id}>
    <div className="grow"><b>{r.farmer.name}</b> <Tag agreement={r}/>
      <small>{r.plan.title} · {day(r.startDate)} to {day(r.endDate)}{r.share !== null && ` · your share ${money(r.share)} (90%, demonstration)`}</small>
      <Farm farmer={r.farmer}/></div>
    {!r.paid && <Confirm label="Cancel agreement" title="Cancel agreement" disabled={mine.saving} text={`${r.farmer.name} has not paid. Cancelling frees the place.`} action={() => mine.run({id: r.id, action: 'cancel'})}/>}
  </li>
  return <PortalPage title="Supervision plans" about="FarmOps sets the plans. Each takes up to three farmers.">
    <Loading data={mine.data} error={mine.loadError} retry={mine.reload}/>
    {mine.error && <p className="formError banner" role="alert">{mine.error}</p>}
    {mine.data && <>
      <section className="panel pageBody"><ul className="rows">{mine.data.capacity.map(p => <li key={p.code}>
        <span className="grow"><b>{p.title}</b><small>{money(p.price)} for {p.months} months · {p.frequency}</small></span>
        <span className="tag">{p.taken} of {p.seats} places taken</span>
      </li>)}</ul></section>
      <section className="panel pageBody"><h2>Your farmers</h2>
        {!connected.length && <p>No farmer is connected yet.</p>}
        <ul className="rows">{connected.map(row)}</ul>
      </section>
      {awaiting.length > 0 && <section className="panel pageBody"><h2>Awaiting payment ({awaiting.length})</h2>
        <ul className="rows">{awaiting.map(row)}</ul>
      </section>}
    </>}
  </PortalPage>
}

export function RequestSummary() {
  const {data, loadError, reload} = useInbox()
  const waiting = data?.requests.filter(r => r.status === 'pending').length
  return <section className="panel pageBody">
    <Loading data={data} error={loadError} retry={reload}/>
    {data && <><dl className="facts"><dt>Requests to answer</dt><dd>{waiting}</dd><dt>Active farmers</dt><dd>{data.farmers.active}</dd><dt>Awaiting payment</dt><dd>{data.farmers.awaitingPayment}</dd></dl>
      <div className="actions"><Link className="primary" to="/supervisor/requests">View requests</Link><Link className="outlined" to="/supervisor/plans">View plans</Link></div></>}
  </section>
}
