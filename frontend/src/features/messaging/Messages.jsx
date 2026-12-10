// Conversations with the people this account works with.
import React, {useEffect, useRef, useState} from 'react'
import {Link, useParams} from 'react-router-dom'
import {MessageSquare} from 'lucide-react'
import {Empty} from '../../components/ui'
import {request} from '../../services/apiClient'
import {Frame, Loading, useRecord} from '../work/shared'
import {useLive} from './live'
import './messages.css'

const when = value => new Date(value).toLocaleString('en-IN', {day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'})

function Thread({contact, reloadContacts}) {
  const [messages, setMessages] = useState(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const end = useRef(null)
  const load = () => request(`/messages/${contact.id}`).then(data => { setMessages(data); reloadContacts() }, e => setError(e.message))
  useEffect(() => { load() }, [contact.id])
  useLive(load)
  useEffect(() => { end.current?.scrollIntoView({block: 'nearest'}) }, [messages?.length])
  async function send(event) {
    event.preventDefault()
    if (!text.trim()) return
    setSending(true); setError('')
    try { setMessages(await request(`/messages/${contact.id}`, {method: 'POST', body: {body: text}})); setText(''); reloadContacts() }
    catch (e) { setError(e.errors?.[0]?.message ?? e.message) }
    finally { setSending(false) }
  }
  return <section className="panel pageBody thread" aria-label={'Conversation with ' + contact.name}>
    <h2>{contact.name}<small>{contact.role}{contact.online && ' · online now'}</small></h2>
    {!messages ? !error && <p role="status">Loading…</p> : <ol aria-live="polite">
      {messages.map(m => <li key={m.id} className={m.senderId === contact.id ? 'theirs' : 'mine'}><p>{m.body}</p><small>{when(m.createdAt)}{m.senderId !== contact.id && m.readAt && ' · Read'}</small></li>)}
      {!messages.length && <li className="empty">No messages yet.</li>}
      <li ref={end} aria-hidden="true"/>
    </ol>}
    {error && <p className="formError" role="alert">{error}</p>}
    {contact.canSend ? <form onSubmit={send}>
      <label htmlFor="message" className="srOnly">Message</label>
      <textarea id="message" rows="2" maxLength="2000" value={text} onChange={e => setText(e.target.value)} placeholder="Write a message"/>
      <button className="primary" disabled={sending || !text.trim()}>{sending ? 'Sending…' : 'Send'}</button>
    </form> : <p className="hint">You are no longer working together, so this conversation is closed. The history stays here.</p>}
  </section>
}

export default function Messages({base}) {
  const {userId} = useParams()
  const {data, error, reload} = useRecord('/messages/contacts')
  useLive(reload)
  const contact = data?.find(c => c.id === Number(userId))
  return <Frame title="Messages" about="Talk to the people you work with.">
    <Loading data={data} error={error} retry={reload}/>
    {data && (!data.length ? <Empty icon={MessageSquare} title="Nobody to message yet">Conversations open once you are working with someone.</Empty> : <div className="messaging">
      <nav aria-label="Conversations" className="panel"><ul>{data.map(c => <li key={c.id}><Link to={`${base}/${c.id}`} aria-current={c.id === contact?.id ? 'page' : undefined}>
        <b>{c.name}</b><small>{c.role}{c.online && ' · online'}{c.last && ' · ' + c.last}</small>{c.unread > 0 && <span className="unreadCount">{c.unread}</span>}</Link></li>)}</ul></nav>
      {contact ? <Thread key={contact.id} contact={contact} reloadContacts={reload}/> : <section className="panel pageBody"><p className="placeholder">{userId ? 'That conversation isn’t available.' : 'Choose a conversation.'}</p></section>}
    </div>)}
  </Frame>
}
