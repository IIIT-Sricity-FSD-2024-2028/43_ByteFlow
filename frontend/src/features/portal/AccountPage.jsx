// The signed-in account: details, contact number, where it is signed in, and password.
import React from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link} from 'react-router-dom'
import ChangePassword from '../auth/ChangePassword'
import {restore} from '../auth/authSlice'
import {roleLabels} from '../auth/roles'
import {when} from '../staff/ui'
import {Form, Frame, Loading, Outcome, Section, Table, useAction, useRecord} from '../work/shared'

export default function AccountPage({links = [], children}) {
  const user = useSelector(s => s.auth.user)
  const dispatch = useDispatch()
  const sessions = useRecord('/auth/sessions')
  const phone = useAction(() => dispatch(restore()))
  const signOut = useAction(sessions.reload)
  return <Frame title="Account" about="Your details and security settings.">
    <Section title="Details"><dl className="facts">
      <dt>Name</dt><dd>{user.name}</dd><dt>Email</dt><dd>{user.email}</dd><dt>Phone</dt><dd>{user.phone ?? '—'}</dd><dt>Role</dt><dd>{roleLabels[user.role]}</dd>
      {children}
    </dl>{links.length > 0 && <div className="actions">{links.map(([text, to]) => <Link key={to} className="outlined" to={to}>{text}</Link>)}</div>}</Section>
    <Section title="Phone number">
      <Outcome action={phone}/>
      <Form saving={phone.saving} button="Change number" submit={body => phone.run('/auth/me/phone', 'PUT', body, 'Phone number changed.')} fields={[{name: 'phone', label: 'New phone number (10–15 digits)', required: true, min: 10, max: 15}]}/>
    </Section>
    <Section title="Signed-in devices" action={sessions.data?.length > 1 && <button type="button" className="outlined" disabled={signOut.saving} onClick={() => signOut.run('/auth/sessions', 'DELETE', undefined, 'Signed out everywhere else.')}>Sign out everywhere else</button>}>
      <Outcome action={signOut}/>
      <Loading data={sessions.data} error={sessions.error} retry={sessions.reload}/>
      {sessions.data && <Table label="Signed-in devices" rows={sessions.data} columns={[
        ['Device', s => <>{(s.userAgent ?? 'Unknown').slice(0, 90)}{s.current && <small>This device</small>}</>], ['Signed in', s => when(s.createdAt)], ['Expires', s => when(s.expiresAt)]]}/>}
    </Section>
    <section className="panel pageBody"><ChangePassword/></section>
  </Frame>
}
