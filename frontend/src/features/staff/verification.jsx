import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link, useParams} from 'react-router-dom'
import {PortalPage} from '../portal/pages'
import {queue, review} from '../portal/slices'
import {Search, Table, useFilters} from './ui'
import {reviewApi} from '../../services/portalApi'
import {CERTIFICATIONS, EVENTS, ID_TYPES, STATUS, day, documentName, size} from '../supervisor/labels'

const Tag = ({status}) => <span className={'tag ' + STATUS[status][1]}>{STATUS[status][0]}</span>
const waiting = a => a.status === 'PENDING_VERIFICATION' || a.status === 'UNDER_REVIEW' && !a.claimedBy
const FILTERS = {
  open: ['Needs review', a => a.status === 'PENDING_VERIFICATION' || a.status === 'UNDER_REVIEW'],
  pending: ['Pending', waiting],
  claimed: ['Claimed', a => a.status === 'UNDER_REVIEW' && Boolean(a.claimedBy)],
  returned: ['Corrections requested', a => a.status === 'INFO_REQUESTED'],
  verified: ['Approved', a => a.status === 'VERIFIED'],
  rejected: ['Rejected', a => a.status === 'REJECTED'],
  lapsed: ['Suspended or expired', a => a.status === 'SUSPENDED' || a.status === 'EXPIRED'],
  all: ['All', () => true]
}
export const countApplications = list => ['pending', 'claimed', 'verified', 'rejected']
  .map(key => [FILTERS[key][0], list.filter(FILTERS[key][1]).length, '/staff/verification?show=' + key])

// The way into an application, saying what can be done there.
export const OpenLink = ({application: a}) => <Link className="outlined linkButton" to={'/staff/verification/' + a.id} aria-label={'Open application from ' + a.name}>
  {a.status === 'PENDING_VERIFICATION' || a.status === 'UNDER_REVIEW' ? 'Review' : 'View'}</Link>
export const needsReview = list => list.filter(FILTERS.open[1])

export function Queue() {
  const dispatch = useDispatch()
  const {data, loadError} = useSelector(s => s.queue)
  const filters = useFilters()
  const filter = FILTERS[filters.values.show] ? filters.values.show : 'open'
  const query = (filters.values.search ?? '').toLowerCase()
  const load = () => dispatch(queue.load())
  useEffect(() => { load() }, [])
  const shown = data?.filter(a => FILTERS[filter][1](a) && (a.name + ' ' + a.email).toLowerCase().includes(query))
  return <PortalPage title="Supervisor applications" about="Submitted applications, oldest first. Unfinished drafts are not listed.">
    <div className="toolbar">
      <Search filters={filters} placeholder="Name or email"/>
      <label>Show<select value={filter} onChange={e => filters.set({show: e.target.value})}>
        {Object.entries(FILTERS).map(([key, [label]]) => <option key={key} value={key}>{label}</option>)}
      </select></label>
      <button className="outlined" onClick={load}>Refresh</button>
    </div>
    {loadError && <p className="formError" role="alert">{loadError}</p>}
    {!data ? !loadError && <p role="status">Loading applications…</p> : <section className="panel pageBody">
      <Table label="Applications" empty="No applications here." rows={shown} columns={[
        ['Applicant', a => <><Link to={'/staff/verification/' + a.id}>{a.name}</Link><small>{a.email}</small></>],
        ['Submitted', a => day(a.submittedAt)],
        ['Version', a => a.version],
        ['Claimed by', a => a.claimedBy ?? '—'],
        ['Status', a => <Tag status={a.status}/>],
        ['', a => <OpenLink application={a}/>]
      ]}/>
    </section>}
  </PortalPage>
}

export function Review() {
  const dispatch = useDispatch()
  const {id} = useParams()
  const {data, loadError, saving} = useSelector(s => s.review)
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  useEffect(() => { setError(''); setDone(''); dispatch(review.load(id)) }, [id])

  // Every action returns the application as it now stands.
  async function run(thunk, body, message) {
    setError('')
    setDone('')
    try { await dispatch(thunk(body)).unwrap(); setDone(message ?? ''); return true }
    catch (e) {
      setError([e.message, ...(e.errors ?? []).filter(x => x.field === 'application').map(x => x.message)].join(' '))
      // Someone else may have changed it.
      if (e.status === 409) dispatch(review.load(id))
      return false
    }
  }
  const back = <p><Link to="/staff/verification">Back to applications</Link></p>
  if (!data || String(data.id) !== id) return <PortalPage title="Application">{back}{loadError ? <p className="formError" role="alert">{loadError}</p> : <p role="status">Loading application…</p>}</PortalPage>

  const {account, personal = {}, education = {}, experience = {}, certifications = [], identity = {}, workplace = {}} = data.data
  const mine = data.status === 'UNDER_REVIEW' && data.claim?.mine
  const decide = (action, message, reason) => run(review.decide, {id, action, reason}, message)
  return <PortalPage title={account.name} about={`Version ${data.version}, submitted ${day(data.submittedAt)}`}>
    {back}
    <section className="panel stack">
      <p><Tag status={data.status}/> {data.claim && (data.claim.mine ? 'Claimed by you' : `Claimed by ${data.claim.name}`)}</p>
      {data.reason && <p>Reason given: {data.reason}</p>}
      {data.expiresAt && data.status === 'VERIFIED' && <p>Valid until {day(data.expiresAt)}.</p>}
      {(data.status === 'PENDING_VERIFICATION' || data.status === 'UNDER_REVIEW' && !data.claim) && <p>Claim this application to approve it, reject it or request corrections.</p>}
      {mine && <p>Check the details and documents, record the photograph comparison, then decide.</p>}
      {data.duplicates.map(text => <p key={text} className="warning">{text}</p>)}
      <div className="actions">
        {mine && <button className="primary" onClick={() => document.getElementById('decision')?.scrollIntoView()}>Go to decision</button>}
        {(data.status === 'PENDING_VERIFICATION' || data.status === 'UNDER_REVIEW' && !data.claim) && <button className="primary" disabled={saving} onClick={() => run(review.claim, id, 'Claimed for two hours.')}>Claim for review</button>}
        {data.status === 'UNDER_REVIEW' && data.claim && <button className="outlined" disabled={saving} onClick={() => run(review.release, id, 'Released to the queue.')}>Release</button>}
      </div>
    </section>

    <section className="panel pageBody"><h2>Applicant</h2><dl className="facts">
      <dt>Email</dt><dd>{account.email}</dd><dt>Phone</dt><dd>{account.phone}</dd>
      <dt>Date of birth</dt><dd>{personal.dob}</dd><dt>Gender</dt><dd>{personal.gender ?? 'Not given'}</dd>
      <dt>Degree</dt><dd>{education.degreeLevel}, {education.program}{education.specialization && `, ${education.specialization}`}</dd>
      <dt>Institution</dt><dd>{education.institutionName}, {education.state}, {education.graduationYear}</dd>
      <dt>Experience</dt><dd>{experience.years} year(s){experience.employer && `, ${experience.employer}`}{experience.startDate && ` since ${experience.startDate}`}</dd>
      <dt>Skills</dt><dd>{experience.skills ?? 'Not given'}</dd>
      <dt>Certifications</dt><dd>{certifications.map(c => <div key={c.type + c.issueDate}>{CERTIFICATIONS.find(t => t[0] === c.type)?.[1]}: {c.issuer}, issued {c.issueDate}{c.expiryDate && `, expires ${c.expiryDate}`}</div>)}</dd>
      <dt>Government ID</dt><dd>{ID_TYPES.find(t => t[0] === identity.governmentIdType)?.[1]} {identity.masked}</dd>
      <dt>Workplace</dt><dd>{[workplace.addressLine, workplace.villageTown, workplace.district, workplace.state, workplace.pinCode].filter(Boolean).join(', ')}<br/>
        <a href={`https://www.openstreetmap.org/?mlat=${workplace.latitude}&mlon=${workplace.longitude}#map=16/${workplace.latitude}/${workplace.longitude}`} target="_blank" rel="noreferrer">Open on the map</a></dd>
    </dl></section>

    <section className="panel pageBody"><h2>Documents</h2><ul className="rows">{data.documents.map(doc =>
      <DocumentRow key={`${data.version}-${doc.id}`} doc={doc} label={documentName(doc, certifications)} href={reviewApi.documentUrl(id, doc.id)} canReview={mine} saving={saving}
        onReview={(decision, reason) => run(review.document, {id, documentId: doc.id, decision, reason}, 'Saved.')}/>)}</ul></section>

    <section className="panel stack"><h2>Identity comparison</h2>
      <p>Compare the passport photograph and live selfie with the government ID.</p>
      <p>{data.identityCheck ? (data.identityCheck.photoMatchesId ? 'Recorded: the photograph matches.' : 'Recorded: the photograph does not match.') : 'Not recorded yet.'}</p>
      {mine && <div className="actions">
        <button className="outlined" disabled={saving} onClick={() => run(review.identity, {id, photoMatchesId: true}, 'Saved.')}>Photo matches</button>
        <button className="outlined" disabled={saving} onClick={() => run(review.identity, {id, photoMatchesId: false}, 'Saved.')}>Does not match</button>
      </div>}
    </section>

    {(mine || data.notes) && <form className="panel stack" onSubmit={e => { e.preventDefault(); run(review.notes, {id, notes: new FormData(e.currentTarget).get('notes')}, 'Notes saved.') }}>
      <h2>Reviewer notes</h2>
      <textarea name="notes" aria-label="Reviewer notes" maxLength={2000} defaultValue={data.notes ?? ''} readOnly={!mine}/>
      {mine && <div className="actions"><button className="outlined" disabled={saving}>Save notes</button></div>}
    </form>}

    {(mine || data.status === 'VERIFIED' || data.status === 'SUSPENDED') && <section className="panel stack" id="decision"><h2>Decision</h2>
      {mine && <>
        {data.blockers.length > 0 && <div className="warning"><p><strong>Before approval:</strong></p><ul>{data.blockers.map(b => <li key={b}>{b}</li>)}</ul></div>}
        <div className="actions"><button className="primary" disabled={saving || data.blockers.length > 0} onClick={() => decide('approve', 'Approved.')}>Approve</button></div>
        <Reasoned label="Request corrections" saving={saving} onConfirm={reason => decide('request-info', 'Sent back to the applicant.', reason)}/>
        <Reasoned label="Reject" saving={saving} onConfirm={reason => decide('reject', 'Rejected.', reason)}/>
      </>}
      {data.status === 'VERIFIED' && <Reasoned label="Suspend" saving={saving} onConfirm={reason => decide('suspend', 'Suspended.', reason)}/>}
      {data.status === 'SUSPENDED' && <div className="actions"><button className="outlined" disabled={saving} onClick={() => decide('reinstate', 'Reinstated.')}>Reinstate</button></div>}
    </section>}
    {error && <p className="formError banner toastline" role="alert">{error}</p>}
    {done && <p className="notice banner toastline" role="status">{done}</p>}

    <section className="panel pageBody"><h2>History</h2><ul className="rows">{data.history.map(e => <li key={e.id}>
      <span className="grow">{EVENTS[e.action]} by {e.actorName}{e.detail && <small>{e.detail}</small>}</span><small>{day(e.createdAt)} · version {e.version}</small>
    </li>)}</ul></section>
  </PortalPage>
}

// An action that needs a reason is written, then confirmed.
function Reasoned({label, onConfirm, saving}) {
  const [open, setOpen] = useState(false)
  const [reason, setReason] = useState('')
  if (!open) return <div className="actions"><button className="outlined" onClick={() => setOpen(true)} disabled={saving}>{label}…</button></div>
  return <form className="field" onSubmit={async e => { e.preventDefault(); if (await onConfirm(reason)) { setOpen(false); setReason('') } }}>
    <label>{label}: what should the applicant know?<textarea autoFocus value={reason} maxLength={2000} onChange={e => setReason(e.target.value)}/></label>
    <div className="actions">
      <button type="button" className="outlined" onClick={() => setOpen(false)}>Cancel</button>
      <button className="primary" disabled={saving || reason.trim().length < 5}>{label}</button>
    </div>
  </form>
}

function DocumentRow({doc, label, href, canReview, saving, onReview}) {
  const [refusing, setRefusing] = useState(false)
  return <li>
    <span className="grow"><a className="docLink" href={href} target="_blank" rel="noreferrer">{label} (preview)</a>
      <small>{doc.originalName} · {size(doc.size)}{doc.docType === 'LIVE_SELFIE' && (doc.captureSource === 'live_camera' ? ' · taken with the camera' : ' · uploaded as a file')}</small>
      {doc.review?.reason && <small>{doc.review.reason}</small>}</span>
    {doc.review && <span className={'tag ' + (doc.review.decision === 'VERIFIED' ? 'good' : 'bad')}>{doc.review.decision === 'VERIFIED' ? 'Valid' : 'Not valid'}</span>}
    {canReview && <span className="pair-buttons">
      <button className="outlined" disabled={saving} onClick={() => onReview('VERIFIED')} aria-label={'Mark valid: ' + label}>Valid</button>
      <button className="outlined" disabled={saving} onClick={() => setRefusing(!refusing)} aria-expanded={refusing} aria-label={'Mark not valid: ' + label}>Not valid</button>
    </span>}
    {refusing && canReview && <Refusal saving={saving} onConfirm={async reason => (await onReview('REJECTED', reason)) && setRefusing(false)}/>}
  </li>
}
function Refusal({onConfirm, saving}) {
  const [reason, setReason] = useState('')
  return <form className="grow field" onSubmit={e => { e.preventDefault(); onConfirm(reason) }}>
    <label>Why is it not valid?<textarea autoFocus value={reason} maxLength={1000} onChange={e => setReason(e.target.value)}/></label>
    <button className="primary" disabled={saving || !reason.trim()}>Save</button>
  </form>
}
