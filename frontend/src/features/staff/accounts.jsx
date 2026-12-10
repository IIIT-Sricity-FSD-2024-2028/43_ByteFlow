import React, {useState} from 'react'
import {useSelector} from 'react-redux'
import {Link, useNavigate, useParams} from 'react-router-dom'
import {PortalPage} from '../portal/pages'
import {Confirm} from '../supervision/shared'
import {Field} from '../auth/form'
import {PUBLIC_ROLES} from '../auth/roles'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {useAction, useRecord} from './records'
import {ACCOUNT_STATUS, AGREEMENT_STATUS, Loading, Outcome, Pager, Search, Select, STAFF, StatusTag, Table, roleName, useFilters, when} from './ui'

const isSuper = user => user.role === 'Superuser'

import {API_URL} from '../../config/env'
export function Accounts() {
  const me = useSelector(s => s.auth.user)
  const filters = useFilters()
  const {data, error, reload} = useRecord('/admin/users' + filters.query)
  const roles = [...PUBLIC_ROLES.map(([value]) => [value, value]), ...(isSuper(me) ? [['staff', 'All staff'], ...STAFF.map(r => [r, roleName(r)])] : [])]
  return <PortalPage title="Accounts" about={isSuper(me) ? 'Everyone with a FarmOps account.' : 'Farmers, workers and supervisors.'}>
    {isSuper(me) && <p><Link className="primary linkButton" to="/staff/users/new">Create staff account</Link> <a href={`${API_URL}/admin/export/users`}>Export all accounts (CSV)</a></p>}
    <div className="toolbar">
      <Search filters={filters} placeholder={me.permissions.includes('users:contact') ? 'Name, email or phone' : 'Name'}/>
      <Select filters={filters} name="role" label="Role" options={roles}/>
      <Select filters={filters} name="status" label="Status" options={Object.entries(ACCOUNT_STATUS).map(([k, v]) => [k, v[0]])}/>
    </div>
    <Loading data={data} error={error} retry={reload}/>
    {data && <section className="panel pageBody">
      <Table label="Accounts" empty="No account matches." rows={data.items} columns={[
        ['Name', u => <Link to={'/staff/users/' + u.id}>{u.name}</Link>],
        ['Role', u => roleName(u.role)],
        ['Email', u => u.email],
        ['Phone', u => u.phone ?? '—'],
        ['Status', u => <StatusTag value={u.status} map={ACCOUNT_STATUS}/>],
        ['Joined', u => day(u.createdAt)]
      ]}/>
      <Pager data={data} filters={filters}/>
    </section>}
  </PortalPage>
}

export function NewStaff() {
  const navigate = useNavigate()
  const action = useAction()
  const [values, setValues] = useState({name: '', email: '', password: '', role: ''})
  const bind = name => ({name, value: values[name], onChange: e => setValues({...values, [name]: e.target.value}), required: true})
  const ready = values.name.trim() && values.email && values.password && values.role
  async function create() {
    const created = await action.run('/admin/staff', 'POST', values)
    if (created) navigate('/staff/users/' + created.id)
  }
  return <PortalPage title="Create staff account" about="Staff sign in at the same page as everyone else.">
    <form className="panel pageBody setupForm narrow" onSubmit={e => { e.preventDefault(); if (values.role !== 'Superuser') create() }}>
      <Field label="Full name" autoComplete="off" {...bind('name')}/>
      <Field label="Work email" type="email" autoComplete="off" {...bind('email')}/>
      <Field label="Temporary password" type="password" autoComplete="new-password" hint="At least 8 characters with letters and numbers. Ask them to change it from Account after signing in." {...bind('password')}/>
      <div className="field"><label htmlFor="role">Role</label><select id="role" {...bind('role')}>
        <option value="">Choose a role</option>{STAFF.map(r => <option key={r} value={r}>{roleName(r)}</option>)}</select></div>
      <Outcome action={action}/>
      <div className="actions">
        {values.role === 'Superuser'
          ? <Confirm className="primary" label="Create account" title="Create a Super Admin" disabled={!ready || action.saving}
              text="A Super Admin has full control of FarmOps, including other staff accounts." action={create}/>
          : <button className="primary" disabled={!ready || action.saving}>Create account</button>}
        <Link className="outlined linkButton" to="/staff/users">Cancel</Link>
      </div>
    </form>
  </PortalPage>
}

export function AccountDetail() {
  const {id} = useParams()
  const me = useSelector(s => s.auth.user)
  const {data, error, reload} = useRecord('/admin/users/' + id)
  const manage = isSuper(me) && me.id !== Number(id)
  return <PortalPage title={data?.name ?? 'Account'} about={data && roleName(data.role)}>
    <p><Link to="/staff/users">Back to accounts</Link></p>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <section className="panel pageBody"><h2>Details</h2><dl className="facts">
        <dt>Status</dt><dd><StatusTag value={data.status} map={ACCOUNT_STATUS}/></dd>
        <dt>Email</dt><dd>{data.email}</dd>
        <dt>Phone</dt><dd>{data.phone ?? '—'}</dd>
        {data.stage && <><dt>Progress</dt><dd>{data.stage}</dd></>}
        <dt>Joined</dt><dd>{day(data.createdAt)}</dd>
        <dt>Last sign-in</dt><dd>{data.lastSignInAt ? when(data.lastSignInAt) : 'Never'}</dd>
        <dt>Open sessions</dt><dd>{data.activeSessions}</dd>
      </dl></section>
      {manage && <Manage account={data} reload={reload}/>}
      {isSuper(me) && me.id === Number(id) && <p className="hint">This is your own account. Another Super Admin has to change its status or role.</p>}
      {data.permissions && !isSuper(data) && <Overrides account={data} reload={reload}/>}
      {data.agreements && ['Farmer', 'Supervisor'].includes(data.role) && <section className="panel pageBody"><h2>Supervision</h2>
        <Table label="Supervision agreements" empty="No requests or agreements." rows={data.agreements} columns={[
          [data.role === 'Farmer' ? 'Supervisor' : 'Farmer', a => data.role === 'Farmer' ? a.supervisor : a.farmer],
          ['Plan', a => `${a.plan}, ${money(a.price)}`],
          ['Status', a => <StatusTag value={a.status} map={AGREEMENT_STATUS}/>],
          ['Paid', a => a.paid ? 'Yes' : 'No'],
          ['Requested', a => day(a.createdAt)]
        ]}/></section>}
      {data.history && <section className="panel pageBody"><h2>Recent activity</h2>
        <Table label="Recent activity" rows={data.history} columns={[['When', e => when(e.createdAt)], ['Action', e => e.action]]}/>
        <p><Link to={'/staff/audit?userId=' + data.id}>Open in the audit log</Link></p></section>}
    </>}
  </PortalPage>
}

function Manage({account, reload}) {
  const action = useAction(reload)
  const [reason, setReason] = useState('')
  const [role, setRole] = useState('')
  const path = '/admin/users/' + account.id
  const blocked = account.status === 'blocked'
  return <section className="panel pageBody"><h2>Manage account</h2>
    <div className="actions">
      {blocked
        ? <Confirm label="Reactivate account" title="Reactivate account" disabled={action.saving} text={`${account.name} will be able to sign in again.`}
            action={() => action.run(path + '/status', 'PUT', {status: 'active'}, 'Account reactivated.')}/>
        : <Confirm label="Suspend account" title="Suspend account" disabled={action.saving} ready={reason.trim().length > 0}
            text={`${account.name} is signed out at once and can’t sign in until reactivated.${account.role === 'Supervisor' ? ' Their farmers keep their agreements.' : ''}`}
            action={async () => { await action.run(path + '/status', 'PUT', {status: 'blocked', reason}, 'Account suspended.'); setReason('') }}>
            <div className="field"><label htmlFor="reason">Reason (recorded in the audit log)</label><textarea id="reason" rows="3" maxLength="500" value={reason} onChange={e => setReason(e.target.value)}/></div>
          </Confirm>}
    </div>
    {STAFF.includes(account.role) && <div className="toolbar">
      <label>Staff role<select value={role || account.role} onChange={e => setRole(e.target.value)}>{STAFF.map(r => <option key={r} value={r}>{roleName(r)}</option>)}</select></label>
      <Confirm label="Change role" title="Change staff role" disabled={action.saving || !role || role === account.role}
        text={`${account.name} becomes ${roleName(role)}. They are signed out and any individual permission exceptions are removed.`}
        action={async () => { await action.run(path + '/role', 'PUT', {role}, 'Role changed.'); setRole('') }}/>
    </div>}
    <Outcome action={action}/>
  </section>
}

function Overrides({account, reload}) {
  const matrix = useRecord('/admin/roles')
  const action = useAction(reload)
  const [form, setForm] = useState({permission: '', granted: 'true', expiresAt: ''})
  const {effective, overrides} = account.permissions
  const path = `/admin/users/${account.id}/permissions`
  const choices = (matrix.data?.permissions ?? []).filter(p => !matrix.data.governance.includes(p))
  return <section className="panel pageBody"><h2>Permissions</h2>
    <p>Currently holds: {effective.length ? effective.join(', ') : 'nothing'}.</p>
    <Table label="Individual exceptions" empty="No individual exceptions. The role decides." rows={overrides.map(o => ({...o, id: o.permission}))} columns={[
      ['Permission', o => o.permission],
      ['Exception', o => o.granted ? 'Granted' : 'Denied'],
      ['Until', o => o.expiresAt ? day(o.expiresAt) : 'Removed'],
      ['', o => <button className="outlined" disabled={action.saving} onClick={() => action.run(`${path}/${o.permission}`, 'DELETE', undefined, 'Exception removed.')}>Remove</button>]
    ]}/>
    <form className="toolbar" onSubmit={e => { e.preventDefault(); action.run(path, 'PUT', {permission: form.permission, granted: form.granted === 'true', expiresAt: form.expiresAt || undefined}, 'Exception saved.') }}>
      <label>Permission<select required value={form.permission} onChange={e => setForm({...form, permission: e.target.value})}><option value="">Choose</option>{choices.map(p => <option key={p}>{p}</option>)}</select></label>
      <label>Exception<select value={form.granted} onChange={e => setForm({...form, granted: e.target.value})}><option value="true">Grant</option><option value="false">Deny</option></select></label>
      <label>Ends (optional)<input type="date" value={form.expiresAt} onChange={e => setForm({...form, expiresAt: e.target.value})}/></label>
      <button className="outlined" disabled={action.saving || !form.permission}>Add exception</button>
    </form>
    <Outcome action={action}/>
  </section>
}
