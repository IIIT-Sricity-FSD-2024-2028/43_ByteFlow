import React, {useEffect} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link, Navigate, Route, Routes} from 'react-router-dom'
import {BadgeCheck, Bell, CalendarDays, ChartNoAxesCombined, CircleAlert, CloudSun, ClipboardCheck, Inbox, LayoutDashboard, LifeBuoy, MapPin, MessageSquare, Sprout, Star, UserRound, UsersRound, Wallet} from 'lucide-react'
import PortalShell from '../portal/PortalShell'
import AccountPage from '../portal/AccountPage'
import {PortalPage} from '../portal/pages'
import {application} from '../portal/slices'
import Verification from './Verification'
import {Plans, RequestSummary, Requests} from '../supervision/supervisor'
import {SupervisorPlan, SupervisorPlans} from '../crops/supervisor'
import {Notifications, SupervisorFarmWeather, SupervisorWeather} from '../crops/weather'
import {Help, MyTicket} from '../support/Help'
import Messages from '../messaging/Messages'
import {Analytics, AnalyticsSummary} from '../work/analytics'
import {Ratings} from '../work/ratings'
import {useRecord} from '../staff/records'
import {supervisorRoutes} from '../work/supervisor'
import {WorkplaceSection} from './sections'
import '../onboarding/onboarding.css'
import '../portal/portal.css'

const VERIFIED = [
  ['', [['Overview', '/supervisor', LayoutDashboard]]],
  ['Advisory', [['Requests', '/supervisor/requests', Inbox], ['Crop plans', '/supervisor/crop-plans', Sprout], ['Weather alerts', '/supervisor/weather-alerts', CloudSun], ['Notifications', '/supervisor/notifications', Bell], ['Farmers', '/supervisor/farmer-details', UsersRound], ['Inspections', '/supervisor/inspections', ClipboardCheck], ['Schedule', '/supervisor/my-schedule', CalendarDays], ['Issues', '/supervisor/issues', CircleAlert], ['Messages', '/supervisor/chat', MessageSquare]]],
  ['Business', [['Supervision plans', '/supervisor/plans', Wallet], ['Analytics', '/supervisor/analytics', ChartNoAxesCombined], ['Ratings', '/supervisor/ratings', Star]]],
  ['You', [['Verification', '/supervisor/verification', BadgeCheck], ['Workplace', '/supervisor/workplace', MapPin], ['Account', '/supervisor/account', UserRound], ['Help & support', '/supervisor/help', LifeBuoy]]]
]
const UNVERIFIED = [['', [['Verification', '/supervisor/verification', BadgeCheck], ['Account', '/supervisor/account', UserRound]]]]

function CropSummary() {
  const {data, error} = useRecord('/supervisor/crops/plans')
  if (error) return <p className="formError" role="alert">{error}</p>
  if (!data) return null
  const waiting = data.filter(p => ['pending_supervisor', 'revision_requested', 'cancellation_requested'].includes(p.status)).length
  return <section className="panel pageBody">
    <dl className="facts"><dt>Crop plans to review</dt><dd>{waiting}</dd><dt>Overdue activities</dt><dd>{data.reduce((n, p) => n + p.overdueCount, 0)}</dd></dl>
    <div className="actions"><Link className="primary" to="/supervisor/crop-plans">Review crop plans</Link><Link className="outlined" to="/supervisor/weather-alerts">Weather alerts</Link></div>
  </section>
}

function Overview() {
  return <PortalPage title="Overview" about="Your account is verified.">
    <RequestSummary/>
    <CropSummary/>
    <div className="crops"><AnalyticsSummary to="/supervisor/analytics"/></div>
    <p><Link className="outlined" to="/supervisor/verification">View verification</Link></p>
  </PortalPage>
}

function Workplace() {
  const dispatch = useDispatch()
  const {data, loadError, saving} = useSelector(s => s.application)
  useEffect(() => { dispatch(application.load()) }, [])
  return <div className="onboarding"><PortalPage title="Workplace" about="Farmers within 15 km of this position will be able to find you.">
    {loadError && <p className="formError" role="alert">{loadError}</p>}
    {data ? <WorkplaceSection data={data} saving={saving} editing/> : !loadError && <p role="status">Loading…</p>}
  </PortalPage></div>
}

export default function SupervisorPortal({verified}) {
  const home = verified ? '/supervisor' : '/supervisor/verification'
  return <PortalShell home={home} groups={verified ? VERIFIED : UNVERIFIED}><Routes>
    <Route path="/supervisor/verification" element={<Verification/>}/>
    <Route path="/supervisor/account" element={<AccountPage links={[['Verification','/supervisor/verification']]}/>}/>
    {verified && <>
      <Route path="/supervisor" element={<Overview/>}/>
      <Route path="/supervisor/workplace" element={<Workplace/>}/>
      <Route path="/supervisor/requests" element={<Requests/>}/>
      <Route path="/supervisor/plans" element={<Plans/>}/>
      <Route path="/supervisor/crop-plans" element={<SupervisorPlans/>}/>
      <Route path="/supervisor/crop-plans/:planId" element={<SupervisorPlan/>}/>
      <Route path="/supervisor/weather-alerts" element={<SupervisorWeather/>}/>
      <Route path="/supervisor/weather-alerts/:farmerId" element={<SupervisorFarmWeather/>}/>
      <Route path="/supervisor/notifications" element={<Notifications/>}/>
      <Route path="/supervisor/chat/:userId?" element={<Messages base="/supervisor/chat"/>}/>
      {supervisorRoutes}
      <Route path="/supervisor/help" element={<Help base="/supervisor/help"/>}/>
      <Route path="/supervisor/help/tickets/:id" element={<MyTicket base="/supervisor/help"/>}/>
      <Route path="/supervisor/analytics" element={<Analytics/>}/>
      <Route path="/supervisor/ratings" element={<Ratings/>}/>
    </>}
    <Route path="*" element={<Navigate replace to={home}/>}/>
  </Routes></PortalShell>
}
