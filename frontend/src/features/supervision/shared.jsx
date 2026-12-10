import React, {useState} from 'react'
import {Dialog} from '../../components/ui'
import {day} from '../supervisor/labels'

export const STATUS = {
  pending: ['Waiting for the supervisor', 'wait'], changes_requested: ['Changes requested', 'wait'], accepted: ['Accepted', 'good'],
  rejected: ['Declined', 'bad'], expired: ['Expired', 'bad'], cancelled: ['Cancelled', 'bad'], ended: ['Ended', '']
}
const EVENTS = {
  requested: 'Request sent', requested_again: 'Requested again', changes_requested: 'Changes requested', resubmitted: 'Sent again',
  accepted: 'Accepted', rejected: 'Declined', ended: 'Term ended', started: 'Renewed term began', expired: 'Expired', cancelled: 'Cancelled',
  payment_succeeded: 'Demo payment succeeded', payment_failed: 'Demo payment failed', payment_cancelled: 'Demo payment cancelled'
}

export function Tag({agreement}) {
  const [label, tone] = agreement.status === 'accepted' && agreement.paid ? [agreement.followsId ? 'Renewal paid' : 'Active', 'good']
    : agreement.status === 'accepted' ? ['Accepted, payment due', 'wait'] : STATUS[agreement.status]
  return <span className={'tag ' + tone}>{label}</span>
}

export function History({events}) {
  return <details className="more-details"><summary>History</summary>
    <ol className="rows">{events.map(e => <li key={e.id}><span className="grow">{EVENTS[e.action] ?? e.action}{e.detail && <small>{e.detail}</small>}</span><small>{day(e.createdAt)}</small></li>)}</ol>
  </details>
}

export function Loading({data, error, retry}) {
  if (error) return <p className="formError" role="alert">{error} <button className="outlined" onClick={retry}>Try again</button></p>
  return data ? null : <p role="status">Loading…</p>
}

// A button that asks before doing something that can't be undone.
export function Confirm({label, title, text, action, disabled, children, ready = true, className = 'outlined'}) {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" className={className} disabled={disabled} onClick={() => setOpen(true)}>{label}</button>
    {open && <Dialog title={title} onClose={() => setOpen(false)}>
      <p>{text}</p>{children}
      <div className="actions">
        <button className="primary" disabled={!ready} onClick={() => { setOpen(false); action() }}>{label}</button>
        <button className="outlined" onClick={() => setOpen(false)}>Go back</button>
      </div>
    </Dialog>}
  </>
}
