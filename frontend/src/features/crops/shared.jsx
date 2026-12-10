// Pieces both sides of a crop plan use.
import React, {useEffect} from 'react'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {Table} from '../staff/ui'
import '../portal/portal.css'
import '../supervision/supervision.css'
import './crops.css'

const TONES = {active: 'good', completed: 'good', pending_supervisor: 'wait', pending_farmer: 'wait', changes_requested: 'wait', revision_requested: 'wait', cancellation_requested: 'wait', cancelled: 'bad'}
export const PlanTag = ({plan}) => <span className={'tag ' + (TONES[plan.status] ?? '')}>{plan.statusLabel}</span>
export const dates = (start, end) => !start ? 'Not set' : !end || end === start ? day(start) : `${day(start)} – ${day(end)}`
export const todayIso = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

export function CropFrame({title, about, tabs, children}) {
  useEffect(() => { document.title = title + ' · FarmOps' }, [title])
  return <div className="page crops"><h1>{title}</h1>{about && <p className="about">{about}</p>}{tabs}{children}</div>
}

export const Section = ({title, action, children}) => <section className="block">
  <div className="blockHead"><h2>{title}</h2>{action}</div>{children}</section>

/** Warnings and the facts behind them, from an assessment. */
export function Checks({assessment, reasons, onReason, readOnly, given}) {
  const a = assessment
  const budget = a.budget && (a.budget.estimate === null ? a.budget.basis : `Estimated ${money(a.budget.estimate)} against your ${money(a.budget.budget)}. ${a.budget.basis}`)
  const soil = a.soil.ratings.map(r => `${r.label} ${r.value}${r.rating ? ` (${r.rating})` : ''}`).join(', ')
  const legumes = a.soilAlternatives
  return <>
    <dl className="facts">
      <dt>Season</dt><dd>{a.season ?? 'Not decided'}{a.season && !a.seasonVerified && ' · to be verified'}</dd>
      {a.sowing && <><dt>Sowing date</dt><dd>{a.sowing.message}</dd></>}
      <dt>Rotation</dt><dd>{a.rotation.previous ? `After ${a.rotation.previous.cropName}. ${a.rotation.notes.join(' ')}` : 'No earlier crop recorded on this plot.'}</dd>
      <dt>Soil</dt><dd>{soil || 'Unknown'}{a.soil.source === 'location' && ' · estimated for your location, not tested'}</dd>
      <dt>Water</dt><dd>{a.water.summary}</dd>
      {budget && <><dt>Budget</dt><dd>{budget}</dd></>}
    </dl>
    {a.warnings.filter(w => w.level === 'warning').map(w => <div className="advisory" key={w.code}>
      <b>{w.title}</b><p>{w.message}</p>
      {w.details?.length > 0 && <ul>{w.details.map(d => <li key={d}>{d}</li>)}</ul>}
      {w.requiresReason && (readOnly ? <p><i>Farmer’s reason:</i> {given?.[w.code] || 'None given'}</p>
        : <label>Why continue anyway?<input value={reasons[w.code] ?? ''} onChange={e => onReason(w.code, e.target.value)} maxLength="1000"/></label>)}
    </div>)}
    {a.warnings.some(w => w.level === 'info') && <ul className="notes">{a.warnings.filter(w => w.level === 'info').map(w => <li key={w.code}><b>{w.title}.</b> {w.message}</li>)}</ul>}
    {legumes && (legumes.instead.length > 0 || legumes.next.crops.length > 0) && <div className="advisory good">
      <b>Legumes that suit this soil</b>
      {legumes.instead.length > 0 && <p>Sow instead on this date: {legumes.instead.map(c => c.name).join(', ')}.</p>}
      {legumes.next.crops.length > 0 && <p>Sow after this crop: {legumes.next.crops.map(c => `${c.name} (from ${day(c.start)})`).join(', ')}.</p>}
    </div>}
  </>
}

/** A timeline as a table. `before` marks what a proposal changes. */
export function Timeline({activities, before, control}) {
  const old = id => before?.find(x => x.id === id)
  const removed = before?.filter(x => !activities.some(a => a.id === x.id)) ?? []
  return <>
    <Table label="Activity timeline" rows={activities} columns={[
      ['When', a => {
        const was = old(a.id)
        return <>{dates(a.start, a.end)}{before && !was && <small className="changed">New</small>}
          {was && (was.start !== a.start || was.end !== a.end) && <small className="changed">Was {dates(was.start, was.end)}</small>}</>
      }],
      ['Activity', a => <><b>{a.title}</b>{a.description && <small>{a.description}</small>}{a.basis && <small>Basis: {a.basis}</small>}</>],
      ...(control ? [['Progress', control]] : [])
    ]}/>
    {removed.length > 0 && <p className="changed">Removed: {removed.map(a => a.title).join(', ')}</p>}
  </>
}
