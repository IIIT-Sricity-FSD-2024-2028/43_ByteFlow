import React from 'react'
import {useSelector} from 'react-redux'
import {Navigate, Route, Routes} from 'react-router-dom'
import {Activity, ArrowLeftRight, BadgeCheck, BookOpen, ClipboardList, FileText, LayoutDashboard, LifeBuoy, Scale, ScrollText, Settings, ShieldCheck, Siren, Sprout, Star, Ticket, TriangleAlert, UserRound, Users} from 'lucide-react'
import PortalShell from '../portal/PortalShell'
import AccountPage from '../portal/AccountPage'
import {Knowledge, SupportSettings, Ticket as SupportTicket, Tickets} from '../support/desk'
import {ErrorLog, Incidents} from '../support/operations'
import {AccountDetail, Accounts, NewStaff} from './accounts'
import {Agreements, AuditLog, Roles, Transactions} from './records-pages'
import {canVerify, Dashboard, Operations, Support, System} from './oversight'
import {Escalations, FarmOperations} from '../work/operations'
import {WageRules} from '../work/wage-rules'
import {RatingAdmin} from '../work/ratings'
import {Queue, Review} from './verification'
import '../portal/portal.css'
import './staff.css'

// [heading, [path, name, icon, page, shown to, extra routes]]. The server enforces every one of these again.
const holds = permission => user => user.permissions.includes(permission)
const superAdmin = permission => user => user.role === 'Superuser' && user.permissions.includes(permission)

const SECTIONS = [
  ['People', [
    ['users', 'Accounts', Users, <Accounts/>, holds('users:view'), [['users/new', <NewStaff/>, superAdmin('staff:create')], ['users/:id', <AccountDetail/>]]],
    ['roles', 'Roles and permissions', ShieldCheck, <Roles/>, superAdmin('permissions:manage')],
    ['ratings', 'Ratings and penalties', Star, <RatingAdmin/>, user => user.role === 'Superuser']
  ]],
  ['Verification', [
    ['verification', 'Applications', BadgeCheck, <Queue/>, canVerify, [['verification/:id', <Review/>]]]
  ]],
  ['Supervision', [
    ['operations', 'Oversight', ClipboardList, <Operations/>, holds('operations:view')],
    ['agreements', 'Agreements', FileText, <Agreements/>, holds('subscriptions:view')],
    ['transactions', 'Transactions', ArrowLeftRight, <Transactions/>, holds('transactions:view')],
    ['farm-operations', 'Farm operations', Sprout, <FarmOperations/>, holds('operations:view')],
    ['wage-rules', 'Wage rules', Scale, <WageRules/>, holds('operations:view')],
    ['escalations', 'Escalations', TriangleAlert, <Escalations/>, holds('operations:view')]
  ]],
  ['Support', [
    ['support', 'Support', LifeBuoy, <Support/>, holds('support:view')],
    ['tickets', 'Tickets', Ticket, <Tickets/>, holds('support:view'), [['tickets/:id', <SupportTicket/>]]],
    ['knowledge', 'Knowledge base', BookOpen, <Knowledge/>, holds('support:view')],
    ['support-settings', 'Support management', Settings, <SupportSettings/>, user => user.role === 'Superuser']
  ]],
  ['Technical', [
    ['system', 'System health', Activity, <System/>, holds('system:view')],
    ['errors', 'Error log', TriangleAlert, <ErrorLog/>, holds('system:view')],
    ['incidents', 'Incidents', Siren, <Incidents/>, user => ['OperationsAdmin', 'TechnicalAdmin', 'Superuser'].includes(user.role)]
  ]],
  ['Governance', [
    ['audit', 'Audit log', ScrollText, <AuditLog/>, holds('audit:view')]
  ]]
]

export default function StaffPortal() {
  const user = useSelector(s => s.auth.user)
  const mine = SECTIONS.map(([title, pages]) => [title, pages.filter(p => p[4](user))]).filter(([, pages]) => pages.length)
  const groups = [
    ['', [['Overview', '/staff', LayoutDashboard]]],
    ...mine.map(([title, pages]) => [title, pages.map(([path, name, Icon]) => [name, '/staff/' + path, Icon])]),
    ['You', [['Account', '/staff/account', UserRound]]]
  ]
  const routes = mine.flatMap(([, pages]) => pages.flatMap(([path, , , page, , extra = []]) =>
    [[path, page], ...extra.filter(([, , shown]) => !shown || shown(user))]))
  return <PortalShell home="/staff" groups={groups}><Routes>
    <Route path="/staff" element={<Dashboard/>}/>
    {routes.map(([path, page]) => <Route key={path} path={'/staff/' + path} element={page}/>)}
    <Route path="/staff/account" element={<AccountPage/>}/>
    <Route path="*" element={<Navigate replace to="/staff"/>}/>
  </Routes></PortalShell>
}
