// Roles, the audit log, agreements and demonstration payments.
import React, {useState} from 'react'
import {Link} from 'react-router-dom'
import {PortalPage} from '../portal/pages'
import {Confirm} from '../supervision/shared'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {useAction, useRecord} from './records'
import {AGREEMENT_STATUS, Loading, Outcome, Pager, PAYMENT_STATUS, Search, Select, STAFF, StatusTag, Table, roleName, useFilters, when} from './ui'

export function Roles() {
  const {data, error, reload} = useRecord('/admin/roles')
  const action = useAction(reload)
  const [edits, setEdits] = useState({})
  const held = role => edits[role] ?? data.roles.find(r => r.name === role)?.permissions ?? []
  const editable = STAFF.filter(r => r !== 'Superuser')
  const toggle = (role, code) => setEdits({...edits, [role]: held(role).includes(code) ? held(role).filter(c => c !== code) : [...held(role), code]})
  async function save(role) {
    if (await action.run(`/admin/roles/${role}/permissions`, 'PUT', {permissions: held(role)}, roleName(role) + ' saved.')) setEdits(({[role]: _, ...rest}) => rest)
  }
  return <PortalPage title="Roles and permissions" about="Changes apply from the person’s next request. The Super Admin always holds everything.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <section className="panel pageBody">
      <Table label="Permissions by role" rows={data.permissions.map(code => ({id: code, code}))} columns={[
        ['Permission', p => <>{p.code}{data.governance.includes(p.code) && <small>Super Admin only</small>}</>],
        ...editable.map(role => [roleName(role), p => <input type="checkbox" aria-label={`${roleName(role)}: ${p.code}`}
          checked={held(role).includes(p.code)} disabled={data.governance.includes(p.code)} onChange={() => toggle(role, p.code)}/>])
      ]}/>
      <p className="hint">Verification also requires the Verification Admin or Super Admin role. For one person, add an exception on their account page.</p>
      <div className="actions">{editable.filter(r => edits[r]).map(role => <Confirm key={role} className="primary" label={'Save ' + roleName(role)} title="Change role permissions"
        disabled={action.saving} text={`This changes what every ${roleName(role)} can do.`} action={() => save(role)}/>)}</div>
      <Outcome action={action}/>
    </section>}
  </PortalPage>
}

const describe = details => Object.entries(details).filter(([, v]) => v !== null && v !== '')
  .map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(' · ')

import {API_URL} from '../../config/env'

export function AuditLog() {
  const filters = useFilters()
  const {data, error, reload} = useRecord('/admin/audit' + filters.query)
  return <PortalPage title="Audit log" about="Sign-ins, refusals and privileged changes. Entries can’t be edited or deleted.">
    <p><a href={`${API_URL}/admin/export/audit?from=${filters.values.from ?? ''}&to=${filters.values.to ?? ''}`}>Export CSV (date range applies)</a></p>
    <div className="toolbar">
      <Search filters={filters} name="action" label="Action contains" placeholder="e.g. account or verification"/>
      <Select filters={filters} name="actorRole" label="Done by" options={['Farmer', 'Worker', 'Supervisor', ...STAFF].map(r => [r, roleName(r)])}/>
      <Select filters={filters} name="targetType" label="About" options={['user', 'application', 'agreement', 'payment', 'role', 'route', 'session', 'ticket', 'article', 'incident', 'wage_rule'].map(t => [t, t])}/>
      <label>From<input type="date" value={filters.values.from ?? ''} onChange={e => filters.set({from: e.target.value})}/></label>
      <label>To<input type="date" value={filters.values.to ?? ''} onChange={e => filters.set({to: e.target.value})}/></label>
    </div>
    {filters.values.userId && <p>Showing one account only. <button className="linkish" onClick={() => filters.set({userId: ''})}>Show everyone</button></p>}
    <Loading data={data} error={error} retry={reload}/>
    {data && <section className="panel pageBody">
      <Table label="Audit entries" empty="No entry matches." rows={data.items} columns={[
        ['When', e => when(e.createdAt)],
        ['By', e => e.actorId ? <>{e.actorName ?? 'Removed account'}<small>{roleName(e.actorRole)}</small></> : 'Not signed in'],
        ['Action', e => e.action],
        ['About', e => e.targetType === 'user' ? <Link to={'/staff/users/' + e.targetId}>account {e.targetId}</Link> : e.targetType ? `${e.targetType} ${e.targetId}` : '—'],
        ['Details', e => <span className="details-cell">{describe(e.details) || '—'}</span>],
        ['Address', e => e.ip ?? '—']
      ]}/>
      <Pager data={data} filters={filters}/>
    </section>}
  </PortalPage>
}

export function Agreements() {
  const filters = useFilters()
  const {data, error, reload} = useRecord('/admin/agreements' + filters.query)
  return <PortalPage title="Agreements" about="Supervision requests and agreements. Read only.">
    <div className="toolbar">
      <Search filters={filters} placeholder="Farmer or supervisor"/>
      <Select filters={filters} name="status" label="Status" options={Object.entries(AGREEMENT_STATUS).map(([k, v]) => [k, v[0]])}/>
    </div>
    <Loading data={data} error={error} retry={reload}/>
    {data && <section className="panel pageBody">
      <Table label="Agreements" empty="No agreement matches." rows={data.items} columns={[
        ['No.', a => a.id], ['Farmer', a => a.farmer], ['Supervisor', a => a.supervisor],
        ['Plan', a => `${a.plan}, ${money(a.price)}`],
        ['Status', a => <StatusTag value={a.status} map={AGREEMENT_STATUS}/>],
        ['Paid', a => a.paid ? 'Yes' : 'No'],
        ['Period', a => a.startDate ? `${day(a.startDate)} to ${day(a.endDate)}` : '—']
      ]}/>
      <Pager data={data} filters={filters}/>
    </section>}
  </PortalPage>
}

export function Transactions() {
  const filters = useFilters()
  const {data, error, reload} = useRecord('/admin/transactions' + filters.query)
  return <PortalPage title="Transactions" about="Demonstration payments only. No money has moved.">
    <p><a href={`${API_URL}/admin/export/transactions`}>Export CSV</a></p>
    <div className="toolbar">
      <Search filters={filters} placeholder="Name, reference or receipt"/>
      <Select filters={filters} name="status" label="Status" options={Object.entries(PAYMENT_STATUS).map(([k, v]) => [k, v[0]])}/>
    </div>
    <Loading data={data} error={error} retry={reload}/>
    {data && <section className="panel pageBody">
      <Table label="Demonstration transactions" empty="No transaction matches." rows={data.items.map(t => ({...t, id: `${t.kind}-${t.id}`}))} columns={[
        ['Date', p => when(p.createdAt)], ['Type', p => p.kind === 'refund' ? 'Refund' : 'Payment'], ['Farmer', p => p.farmer], ['Supervisor', p => p.supervisor],
        ['Amount', p => money(p.amount)], ['Platform 10%', p => p.platformAmount === null ? '—' : money(p.platformAmount)],
        ['Status', p => <StatusTag value={p.status} map={PAYMENT_STATUS}/>],
        ['Reference', p => <>{p.reference}{p.receiptNumber && <small>{p.receiptNumber}</small>}</>]
      ]}/>
      <Pager data={data} filters={filters}/>
    </section>}
  </PortalPage>
}
