import React from 'react'
import {API_URL} from '../../config/env'
import {Tag} from '../work/shared'
import {when} from '../staff/ui'

const TONES = {OPEN: 'open', IN_PROGRESS: 'in_progress', WAITING_FOR_CUSTOMER: 'pending', RESOLVED: 'resolved', CLOSED: 'closed'}
export const Status = ({value}) => <Tag value={TONES[value]} label={value.replaceAll('_', ' ').toLowerCase()}/>

export function Conversation({ticket, base}) {
  return <>
    <p className="preserve">{ticket.description}</p>
    {ticket.files.length > 0 && <ul className="notes">{ticket.files.map(f => <li key={f.id}><a href={`${API_URL}${base}/files/${f.id}`}>{f.name}</a> ({Math.ceil(f.size / 1024)} KB)</li>)}</ul>}
    <ul className="rows">{ticket.messages.map(m => <li key={m.id}><span className="grow"><b>{m.author}{m.internal && <span className="tag wait">Staff only</span>}</b><span className="preserve">{m.body}</span></span><small>{when(m.createdAt)}</small></li>)}</ul>
    <details className="more-details"><summary>History</summary><ul className="rows">{ticket.history.map(h => <li key={h.id}><span className="grow">{h.event.replaceAll('_', ' ').toLowerCase()}{h.detail && <small>{h.detail}</small>}</span><small>{when(h.createdAt)}</small></li>)}</ul></details>
  </>
}

export function Articles({articles, action}) {
  return articles.length ? articles.map(a => <details key={a.id} className="more-details"><summary>{a.title} <small>{a.category}{a.status === 'draft' && ' · draft'}</small></summary>
    <p className="preserve">{a.body}</p>{action?.(a)}</details>) : <p className="empty">No articles published yet.</p>
}
