// Role dashboards and the operations, technical and support pages. Every figure comes from the server.
import React, {useState} from 'react'
import {useSelector} from 'react-redux'
import {Link, useNavigate} from 'react-router-dom'
import {PortalPage} from '../portal/pages'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {useRecord} from './records'
import {countApplications, needsReview, OpenLink} from './verification'
import {ACCOUNT_STATUS, AGREEMENT_STATUS, Loading, StatusTag, Table, roleName, when} from './ui'

export const canVerify = user => ['SupervisorVerificationAdmin', 'Superuser'].includes(user.role) && user.permissions.includes('verification:view')

export function Counts({items}) {
  return <ul className="counts">{items.map(([label, value, to]) => <li key={label}>
    <strong>{value}</strong>{to ? <Link to={to}>{label}</Link> : <span>{label}</span>}</li>)}</ul>
}

function AccountSummary() {
  const {data, error, reload} = useRecord('/admin/overview')
  const total = (role, status) => (data?.accounts ?? []).filter(a => (!role || a.role === role) && (!status || a.status === status)).reduce((n, a) => n + a.count, 0)
  const roles = [...new Set((data?.accounts ?? []).map(a => a.role))].sort()
  return <section className="panel pageBody"><h2>Accounts</h2>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Counts items={[['All accounts', total(), '/staff/users'], ['Registered in the last 7 days', data.registeredThisWeek], ['Suspended', total(null, 'blocked'), '/staff/users?status=blocked']]}/>
      <Table label="Accounts by role and status" rows={roles.map(role => ({id: role, role}))} columns={[
        ['Role', r => <Link to={'/staff/users?role=' + r.role}>{roleName(r.role)}</Link>],
        ...['active', 'PENDING_VERIFICATION', 'blocked'].map(s => [ACCOUNT_STATUS[s][0], r => total(r.role, s)]),
        ['Total', r => total(r.role)]
      ]}/>
    </>}
  </section>
}

function VerificationSummary() {
  const {data, error, reload} = useRecord('/verification/applications')
  const open = data ? needsReview(data) : []
  return <section className="panel pageBody"><h2>Supervisor applications</h2>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Counts items={countApplications(data)}/>
      <ul className="rows">{open.slice(0, 5).map(a => <li key={a.id}>
        <span className="grow">{a.name}<small>Submitted {day(a.submittedAt)}{a.claimedBy && ` · claimed by ${a.claimedBy}`}</small></span>
        <OpenLink application={a}/></li>)}</ul>
      {!open.length && <p className="empty">No application is waiting for review.</p>}
      <p><Link className="primary linkButton" to="/staff/verification">Open applications</Link></p>
    </>}
  </section>
}

function SupervisionSummary() {
  const {data, error, reload} = useRecord('/admin/operations')
  const count = status => data.agreements.find(a => a.status === status)?.count ?? 0
  return <section className="panel pageBody"><h2>Supervision</h2>
    <Loading data={data} error={error} retry={reload}/>
    {data && <Counts items={[['Farmers with supervision', data.farmers.supervised, '/staff/operations'], ['Requests waiting', count('pending'), '/staff/operations'],
      ['Accepted, not paid', data.awaitingPayment.length, '/staff/operations'], ['Verified supervisors', data.supervisors.filter(s => s.verified).length, '/staff/operations']]}/>}
  </section>
}

function HealthSummary() {
  const {data, error, reload} = useRecord('/admin/system')
  return <section className="panel pageBody"><h2>System</h2>
    <Loading data={data} error={error} retry={reload}/>
    {data && <Counts items={[['Database', data.database.status, '/staff/system'], ['Failed sign-ins, 24 h', data.lastDay.failedSignIns], ['Refused requests, 24 h', data.lastDay.deniedRequests], ['Open sessions', data.lastDay.activeSessions]]}/>}
  </section>
}

export function Dashboard() {
  const user = useSelector(s => s.auth.user)
  const has = permission => user.permissions.includes(permission)
  const sections = [
    has('users:view') && <AccountSummary key="accounts"/>,
    canVerify(user) && <VerificationSummary key="verification"/>,
    has('operations:view') && <SupervisionSummary key="supervision"/>,
    has('system:view') && <HealthSummary key="system"/>
  ].filter(Boolean)
  return <PortalPage title={roleName(user.role)} about="Staff workspace">
    {sections.length ? sections : <section className="panel pageBody"><p>Your account has no tools yet. Ask a Super Admin to check your permissions.</p></section>}
  </PortalPage>
}

export function Operations() {
  const {data, error, reload} = useRecord('/admin/operations')
  return <PortalPage title="Supervision oversight" about="Allocations and where they are stuck. You can view these, not change them.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <section className="panel pageBody"><h2>Farmers</h2>
        <Counts items={[['Registered', data.farmers.total], ['Profile complete', data.farmers.profileComplete], ['With supervision', data.farmers.supervised]]}/>
        <Table label="Requests by status" empty="No requests yet." rows={data.agreements.map(a => ({...a, id: a.status}))} columns={[
          ['Request status', a => <StatusTag value={a.status} map={AGREEMENT_STATUS}/>], ['Number', a => a.count]]}/>
      </section>
      <section className="panel pageBody"><h2>Supervisors</h2>
        <Table label="Supervisor allocation" empty="No supervisors yet." rows={data.supervisors} columns={[
          ['Name', s => <Link to={'/staff/users/' + s.id}>{s.name}</Link>],
          ['Verified', s => s.verified ? 'Yes' : s.farmers ? <span className="tag bad">No, has farmers</span> : 'No'],
          ['District', s => s.district ?? 'No workplace'],
          ['Farmers', s => `${s.farmers} of ${data.seatsPerSupervisor}`],
          ['Requests waiting', s => s.waiting]]}/>
      </section>
      <section className="panel pageBody"><h2>Accepted, waiting for payment</h2>
        <Table label="Awaiting payment" empty="Nothing is waiting for payment." rows={data.awaitingPayment} columns={[
          ['Farmer', a => a.farmer], ['Supervisor', a => a.supervisor], ['Plan', a => `${a.plan}, ${money(a.price)}`], ['Requested', a => day(a.createdAt)]]}/>
        <p><Link to="/staff/agreements">All agreements</Link></p>
      </section>
    </>}
  </PortalPage>
}

const uptime = seconds => `${Math.floor(seconds / 3600)} h ${Math.floor(seconds % 3600 / 60)} min`

export function System() {
  const {data, error, reload} = useRecord('/admin/system')
  return <PortalPage title="System health" about="What this server can report about itself right now.">
    <p><button className="outlined" onClick={reload}>Check again</button></p>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <section className="panel pageBody"><h2>Application</h2><dl className="facts">
        <dt>Checked</dt><dd>{when(data.checkedAt)}</dd>
        <dt>API</dt><dd><span className="tag good">Up</span> for {uptime(data.api.uptimeSeconds)}</dd>
        <dt>Database</dt><dd><span className={'tag ' + (data.database.status === 'up' ? 'good' : 'bad')}>{data.database.status === 'up' ? 'Up' : 'Down'}</span>{data.database.latencyMs !== null && ` ${data.database.latencyMs} ms`}</dd>
        <dt>Migrations applied</dt><dd>{data.database.migrations ?? '—'}</dd>
        <dt>Memory in use</dt><dd>{data.api.memoryMb} MB</dd>
        <dt>Node</dt><dd>{data.api.node}</dd>
        <dt>Environment</dt><dd>{data.api.environment}</dd>
        {data.services.map(s => <React.Fragment key={s.name}><dt>{s.name}</dt><dd>{s.state}</dd></React.Fragment>)}
      </dl></section>
      <section className="panel pageBody"><h2>Failed sign-ins and refused requests</h2>
        <p className="hint">Latest 20. Who made them is in the audit log, which needs its own permission.</p>
        <Table label="Security events" empty="None recorded." rows={data.events} columns={[
          ['When', e => when(e.createdAt)], ['Event', e => e.action === 'access.denied' ? 'Refused request' : 'Failed sign-in'],
          ['Role', e => e.actorRole ? roleName(e.actorRole) : '—'], ['Route', e => e.route ?? '—']]}/>
      </section>
    </>}
  </PortalPage>
}

export function Support() {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  return <PortalPage title="Support" about="Find a person and see where they are in FarmOps.">
    <section className="panel pageBody"><h2>Look up an account</h2>
      <form className="searchForm" role="search" onSubmit={e => { e.preventDefault(); navigate('/staff/users?search=' + encodeURIComponent(text.trim())) }}>
        <label>Name, email or phone<input type="search" value={text} onChange={e => setText(e.target.value)}/></label>
        <button className="primary" disabled={!text.trim()}>Find</button>
      </form>
      <p className="hint">Opening a record is logged. You can view accounts but not change them.</p>
    </section>
    <section className="panel pageBody"><h2>Support work</h2>
      <p><Link to="/staff/tickets">Open the ticket queue</Link> or the <Link to="/staff/knowledge">knowledge base</Link>.</p>
    </section>
  </PortalPage>
}
