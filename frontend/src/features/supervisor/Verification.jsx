import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {restore} from '../auth/authSlice'
import {StepBar} from '../onboarding/controls'
import {PortalPage} from '../portal/pages'
import {application} from '../portal/slices'
import {supervisorApi} from '../../services/portalApi'
import {About, Certifications, Documents, Identity, Qualifications, ReviewAndSubmit, WorkplaceSection} from './sections'
import {EVENTS, STATUS, day, documentLabel, documentName} from './labels'

const STEPS = [
  ['about', 'About you', About],
  ['qualifications', 'Qualifications', Qualifications],
  ['certifications', 'Certifications', Certifications],
  ['identity', 'ID', Identity],
  ['workplace', 'Workplace', WorkplaceSection],
  ['documents', 'Photos', Documents],
  ['submit', 'Submit', ReviewAndSubmit]
]

function Form({data, saving}) {
  // Later steps stay closed until each earlier one is complete.
  const open = STEPS.findIndex(([key]) => !data.steps[key])
  const [step, setStep] = useState(() => open === -1 ? STEPS.length - 1 : open)
  const go = index => { setStep(index); window.scrollTo(0, 0) }
  const [id, , Part] = STEPS[step]
  return <>
    <StepBar current={step} onGo={go} disabled={saving}
      steps={STEPS.map(([key, label], index) => ({id: key, label, done: data.steps[key], locked: open !== -1 && index > open && index > step}))}/>
    <Part key={id} data={data} saving={saving} next={() => go(step + 1)}/>
  </>
}

function History({events}) {
  if (!events.length) return null
  return <section className="panel pageBody"><h2>History</h2><ul className="rows">{events.map(event => <li key={event.id}>
    <span className="grow">{EVENTS[event.action]}{event.detail && <small>{event.detail}</small>}</span><small>{day(event.createdAt)} · version {event.version}</small>
  </li>)}</ul></section>
}

export default function Verification() {
  const dispatch = useDispatch()
  const {data, loadError, saving} = useSelector(s => s.application)
  const [fresh, setFresh] = useState(false)
  const load = () => dispatch(application.load()).unwrap().then(() => {
    setFresh(true)
    // An approval since sign-in opens the rest of the portal.
    dispatch(restore())
  }, () => {})
  useEffect(() => { load() }, [])
  if (loadError) return <PortalPage title="Verification"><p className="formError" role="alert">{loadError}</p><button className="outlined" onClick={load}>Try again</button></PortalPage>
  if (!fresh || !data) return <PortalPage title="Verification"><p role="status">Loading your application…</p></PortalPage>
  const [label, tone, text] = STATUS[data.status]
  return <div className="onboarding">
    <PortalPage title="Verification">
      <section className="panel stack">
        <p><span className={'tag ' + tone}>{label}</span></p>
        <p>{text}</p>
        {data.reason && <div className="warning"><p><strong>From the reviewer:</strong> {data.reason}</p>
          {data.corrections.map(c => <p key={c.docType}>{documentLabel(c.docType)}: {c.reason}</p>)}</div>}
        {data.submittedAt && <p className="hint">Version {data.version}, submitted {day(data.submittedAt)}{data.status === 'VERIFIED' && `. Valid until ${day(data.expiresAt)}`}.</p>}
        {!data.editable && <button type="button" className="outlined" onClick={load}>Check status</button>}
      </section>
      {data.editable ? <Form data={data} saving={saving}/> : <section className="panel pageBody">
        <h2>Submitted documents</h2>
        <ul className="rows">{data.documents.map(d => <li key={d.id}><span className="grow">{documentName(d, data.draft.certifications)}</span>
          <a href={supervisorApi.documentUrl(d.id)} target="_blank" rel="noreferrer">{d.originalName}</a></li>)}</ul>
      </section>}
      <History events={data.history}/>
    </PortalPage>
  </div>
}
