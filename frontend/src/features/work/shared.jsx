// Forms and pieces shared by the farm-work pages of every role.
import React, {useState} from 'react'
import {NavLink} from 'react-router-dom'
import {CropFrame, Section, todayIso} from '../crops/shared'
import {Loading, Outcome, Table} from '../staff/ui'
import {useAction, useRecord} from '../staff/records'
import {Confirm} from '../supervision/shared'
import {day} from '../supervisor/labels'
import {request} from '../../services/apiClient'
import {API_URL} from '../../config/env'

export {CropFrame as Frame, Section, Loading, Outcome, Table, useAction, useRecord, Confirm, day, todayIso}

export const rupees = value => (Number(value) < 0 ? '−₹' : '₹') + Math.abs(Number(value ?? 0)).toLocaleString('en-IN', {maximumFractionDigits: 2})
export const time = value => value ? new Date(value).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'}) : '—'
export const options = list => list.map(v => Array.isArray(v) ? v : [v, String(v).replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())])

const TONES = {approved: 'good', accepted: 'good', paid: 'good', completed: 'good', resolved: 'good', closed: 'good', good: 'good', present: 'good', submitted: 'good', verified: 'good',
  rejected: 'bad', declined: 'bad', cancelled: 'bad', expired: 'bad', unfinished: 'bad', out: 'bad', escalated: 'bad', outside_radius: 'bad',
  pending: 'wait', pending_checkin: 'wait', pending_checkout: 'wait', pending_review: 'wait', in_progress: 'wait', low: 'wait', awaiting: 'wait', open: 'wait', draft: 'wait'}
export const Tag = ({value, label}) => <span className={'tag ' + (TONES[value] ?? '')}>{label ?? String(value).replaceAll('_', ' ')}</span>

export function Tabs({items}) {
  return <nav className="tabs" aria-label="Sections">{items.map(([to, label]) => <NavLink key={to} to={to} end>{label}</NavLink>)}</nav>
}

// fields: {name, label, type, options, required, min, max, step, wide, hint}. Empty values are left out.
export function Form({fields, initial = {}, submit, button, saving, reset = true, children}) {
  const blank = () => Object.fromEntries(fields.map(f => [f.name, initial[f.name] ?? (f.type === 'checks' ? [] : f.type === 'tick' ? false : f.type === 'select' && f.required ? f.options[0]?.[0] ?? '' : '')]))
  const [values, setValues] = useState(blank)
  const set = (name, value) => setValues(v => ({...v, [name]: value}))
  // A required choice that arrived after the form opened falls back to the first option.
  const current = f => f.type === 'select' && f.required && !f.options.some(([v]) => String(v) === String(values[f.name])) ? f.options[0]?.[0] ?? '' : values[f.name]
  async function send(event) {
    event.preventDefault()
    const body = {}
    for (const f of fields) {
      const value = current(f)
      if (value === '' || value === undefined || (Array.isArray(value) && !value.length)) continue
      body[f.name] = f.type === 'number' || f.numeric ? Number(value) : typeof value === 'string' ? value.trim() : value
    }
    if (await submit(body) !== undefined && reset) setValues(blank())
  }
  return <form onSubmit={send}>
    <div className="formGrid">{fields.map(f => {
      if (f.type === 'checks') return <fieldset key={f.name}><legend>{f.label}</legend>
        {f.options.length ? f.options.map(([v, text]) => <label key={v}><input type="checkbox" checked={values[f.name].includes(v)} onChange={e => set(f.name, e.target.checked ? [...values[f.name], v] : values[f.name].filter(x => x !== v))}/>{text}</label>)
          : <small>{f.hint}</small>}</fieldset>
      if (f.type === 'tick') return <label key={f.name} className="tick"><input type="checkbox" checked={values[f.name]} onChange={e => set(f.name, e.target.checked)}/>{f.label}</label>
      const props = {value: current(f), required: f.required, onChange: e => set(f.name, e.target.value)}
      return <label key={f.name} className={f.wide || f.type === 'textarea' ? 'wide' : undefined}>{f.label}
        {f.type === 'select' ? <select {...props}>{!f.required && <option value="">{f.hint ?? 'None'}</option>}{f.options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}</select>
          : f.type === 'textarea' ? <textarea {...props} maxLength={f.max} minLength={f.min}/>
          : <input {...props} type={f.type ?? 'text'} min={f.type === 'number' || f.type === 'date' ? f.min : undefined} max={f.type === 'number' || f.type === 'date' ? f.max : undefined}
              step={f.type === 'number' ? f.step ?? '0.01' : undefined} minLength={f.type ? undefined : f.min} maxLength={f.type ? undefined : f.max}/>}
      </label>
    })}</div>
    {children}
    <div className="actions"><button className="primary" disabled={saving}>{saving ? 'Saving…' : button}</button></div>
  </form>
}

/** The device position, or the reason there is none. */
export const locate = () => new Promise(resolve => {
  if (!navigator.geolocation) return resolve({locationError: 'unavailable'})
  navigator.geolocation.getCurrentPosition(
    ({coords}) => resolve({location: {latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy}}),
    error => resolve({locationError: error.code === 1 ? 'permission_denied' : error.code === 3 ? 'timeout' : 'unavailable'}),
    {enableHighAccuracy: true, timeout: 10000, maximumAge: 0})
})

export const Photos = ({base, photos}) => photos.length > 0 && <div className="thumbs">{photos.map(p =>
  <a key={p.id} href={`${API_URL}${base}/${p.id}`} target="_blank" rel="noreferrer"><img src={`${API_URL}${base}/${p.id}`} alt={p.name} crossOrigin="use-credentials"/></a>)}</div>

export function PhotoInput({path, onDone}) {
  const [message, setMessage] = useState('')
  async function upload(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 2 * 1024 * 1024) return setMessage('The photo must be 2 MB or smaller.')
    const body = new FormData()
    body.append('file', file)
    setMessage('Uploading…')
    try { await request(path, {method: 'POST', body, timeout: 60000}); setMessage('Photo added.'); onDone?.() }
    catch (e) { setMessage(e.message) }
  }
  return <label>Add a photo (PNG or JPEG)<input type="file" accept="image/png,image/jpeg" onChange={upload}/>{message && <small role="status">{message}</small>}</label>
}

/** One day's attendance, as the worker and the farmer both see it. */
export const attendanceColumns = [
  ['Date', r => day(r.date)],
  ['In and out', r => `${time(r.checkIn)} – ${time(r.checkOut)}`],
  ['Hours', r => r.checkOut ? r.hours : '—'],
  ['Location', r => <><Tag value={r.verification.status}/><small>{r.verification.message}</small></>],
  ['Status', r => <Tag value={r.status}/>]
]

// Payments recorded under the first formula keep the lines they were calculated with.
export function WageLines({b}) {
  return b.attendanceAmount === undefined ? <>
    <dt>Task hours</dt><dd>{b.taskHours} at 90% of the hourly rate: {rupees(b.taskAmount)}</dd>
    <dt>Other hours</dt><dd>{b.otherHours} at 10% of the hourly rate: {rupees(b.otherAmount)}</dd>
    <dt>Tips</dt><dd>{rupees(b.tips)}</dd>
  </> : <>
    <dt>Attendance pay</dt><dd>90% × (daily wage ÷ 8) × {b.attendedHours} approved hours = {rupees(b.attendanceAmount)}</dd>
    <dt>Task incentive</dt><dd>10% × (daily wage ÷ 8) × {b.incentiveHours} h = {rupees(b.taskAmount)}{b.incentiveHours < b.taskHours && ` (${b.taskHours} task hours, limited to attended hours)`}</dd>
    {b.overtimeHours > 0 && <><dt>Overtime</dt><dd>{b.overtimeHours} h (regular {b.regularHours} h){b.overtimeAmount !== undefined && `: ${rupees(b.overtimeAmount)}`}</dd></>}
    {b.minimumTopUp > 0 && <><dt>Minimum wage top-up</dt><dd>{rupees(b.minimumTopUp)}</dd></>}
    {b.guaranteed !== undefined && <><dt>Guaranteed pay</dt><dd>{rupees(b.guaranteed)}</dd></>}
    <dt>Approved tips</dt><dd>{rupees(b.tips)}</dd>
  </>
}

export const WageDetail = ({b}) => <>
  <ul className="notes">
    {b.days.map(d => <li key={'d' + d.id}>{day(d.date)}: {d.hours} h{d.overtimeHours > 0 && ` (${d.overtimeHours} h overtime)`} at {rupees(d.dailyWage)} a day</li>)}
    {b.tasks.map(t => <li key={'t' + t.id}>{t.title}: {t.incentiveHours ?? t.hours} h{t.incentiveHours !== undefined && ` of ${t.hours} estimated`} at {rupees(t.dailyWage)} a day{t.tip > 0 && `, tip ${rupees(t.tip)}`}</li>)}
  </ul>
  {b.rules?.map(r => <p className="notes" key={r.state + r.effectiveFrom}>{r.state} rule from {day(r.effectiveFrom)}: {r.source}</p>)}
  {(b.flags ?? ['No overtime rate was applied. Check that the pay met the minimum wage for this work.']).map(f => <p className="notes" key={f}>{f}</p>)}
</>

export function Slip({payment}) {
  const b = payment.breakdown
  return <details><summary>How it was worked out</summary>
    <dl className="facts">
      <dt>Days attended</dt><dd>{b.daysAttended} ({b.attendedHours} hours)</dd>
      <WageLines b={b}/>
      {b.adjustments?.map((a, i) => <React.Fragment key={i}><dt>Adjustment</dt><dd>{rupees(a.amount)}, {a.reason}</dd></React.Fragment>)}
      <dt>Amount</dt><dd><b>{rupees(payment.amount)}</b></dd>
      {payment.status === 'paid' && <><dt>Paid</dt><dd>{rupees(payment.paidAmount)} by {payment.method} on {day(payment.paidOn)}{payment.reference && `, ref ${payment.reference}`}</dd></>}
      {payment.status === 'pending' && payment.paidAmount > 0 && <><dt>Part paid</dt><dd>{rupees(payment.paidAmount)} so far, {rupees(payment.outstanding)} outstanding</dd></>}
    </dl>
    <WageDetail b={b}/>
    <button type="button" className="outlined" onClick={() => window.print()}>Print</button>
  </details>
}
