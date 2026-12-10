// Help articles and the account's own support tickets.
import React, {useState} from 'react'
import {Link, useNavigate, useParams} from 'react-router-dom'
import {request} from '../../services/apiClient'
import {when} from '../staff/ui'
import {Confirm, Form, Frame, Loading, Outcome, Section, Table, useAction, useRecord} from '../work/shared'
import {Articles, Conversation, Status} from './shared'

export function Help({base}) {
  const categories = useRecord('/support/categories').data
  const articles = useRecord('/support/articles')
  const tickets = useRecord('/support/tickets')
  const action = useAction(tickets.reload)
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const found = (articles.data ?? []).filter(a => `${a.title} ${a.body} ${a.category}`.toLowerCase().includes(search.trim().toLowerCase()))
  return <Frame title="Help & support" about="Read the help articles, or ask the FarmOps support team.">
    <Loading data={tickets.data} error={tickets.error || articles.error} retry={tickets.reload}/>
    <Section title="Help articles">
      <label>Search articles<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label>
      {articles.data && <Articles articles={found}/>}
    </Section>
    {tickets.data && <Section title="Your tickets"><Table label="Your tickets" rows={tickets.data} empty="You have not opened a ticket." columns={[
      ['Subject', t => <Link className="link" to={`${base}/tickets/${t.id}`}>{t.subject}</Link>], ['Category', t => t.category], ['Status', t => <Status value={t.status}/>], ['Opened', t => when(t.createdAt)]]}/></Section>}
    <Section title="Open a ticket">
      <Outcome action={action}/>
      <Form saving={action.saving} button="Send to support" submit={async body => {
        const made = await action.run('/support/tickets', 'POST', body, 'Ticket opened.')
        if (made) navigate(`${base}/tickets/${made.id}`)
        return made
      }} fields={[
        {name: 'categoryId', label: 'Category', type: 'select', required: true, numeric: true, options: (categories ?? []).map(c => [c.id, c.name])},
        {name: 'subject', label: 'Subject', required: true, min: 5, max: 150},
        {name: 'description', label: 'What happened?', type: 'textarea', required: true, min: 10, max: 4000}
      ]}/>
    </Section>
  </Frame>
}

export function MyTicket({base}) {
  const {id} = useParams()
  const path = `/support/tickets/${id}`
  const {data: t, error, reload} = useRecord(path)
  const action = useAction(reload)
  const [upload, setUpload] = useState('')
  async function attach(event) {
    const file = event.target.files[0]
    event.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return setUpload('A file must be 5 MB or smaller.')
    const body = new FormData()
    body.append('file', file)
    setUpload('Uploading…')
    try { await request(path + '/files', {method: 'POST', body, timeout: 60000}); setUpload('File added.'); reload() }
    catch (e) { setUpload(`${e.message} Choose the file again to retry.`) }
  }
  const message = (url, button, done) => <Form saving={action.saving} button={button} submit={body => action.run(url, 'POST', body, done)} fields={[{name: 'body', label: 'Message', type: 'textarea', required: true, max: 4000}]}/>
  return <Frame title={t?.subject ?? 'Ticket'} about={t && `${t.category} · opened ${when(t.createdAt)}`}>
    <p><Link to={base}>All help</Link></p>
    <Loading data={t} error={error} retry={reload}/>
    <Outcome action={action}/>
    {t && <>
      <Section title="Conversation" action={<Status value={t.status}/>}>
        <p className="hint">{t.agentName ? `${t.agentName} is handling this.` : 'Waiting for an agent.'}{!t.resolvedAt && !t.closedAt && ` Resolution due ${when(t.resolutionDue)}.`}</p>
        <Conversation ticket={t} base={path}/>
        {t.status !== 'CLOSED' && <label>Attach a photo or PDF<input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" onChange={attach}/>{upload && <small role="status">{upload}</small>}</label>}
      </Section>
      {['OPEN', 'IN_PROGRESS', 'WAITING_FOR_CUSTOMER'].includes(t.status) && <Section title="Reply">{message(path + '/messages', 'Send reply', 'Sent.')}</Section>}
      {t.status === 'RESOLVED' && <Section title="Is it fixed?">
        <Confirm label="Yes, close it" title="Close ticket" text="The ticket will be closed." action={() => action.run(path + '/confirm', 'POST', undefined, 'Closed.')}/>
        {t.canReopen && <><p className="hint">If not, reopen it within seven days.</p>{message(path + '/reopen', 'Reopen', 'Reopened.')}</>}
      </Section>}
      {['RESOLVED', 'CLOSED'].includes(t.status) && <Section title="Rate the service">{t.rating ? <p>You rated this {t.rating} out of 5.</p>
        : <Form saving={action.saving} button="Submit rating" submit={body => action.run(path + '/rating', 'POST', body, 'Thank you.')} fields={[
          {name: 'rating', label: 'Rating, 1 to 5', type: 'number', step: '1', min: 1, max: 5, required: true}, {name: 'feedback', label: 'Comment (optional)', type: 'textarea', max: 1000}]}/>}</Section>}
    </>}
  </Frame>
}
