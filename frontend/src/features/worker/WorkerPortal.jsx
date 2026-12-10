import React, {useEffect} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link, Navigate, Route, Routes} from 'react-router-dom'
import {Bell, CalendarDays, CircleAlert, ClipboardCheck, LayoutDashboard, Mailbox, PlaneTakeoff, Search, Star, UserRound, Wallet, MessageSquare, ChartNoAxesCombined, LifeBuoy} from 'lucide-react'
import PortalShell from '../portal/PortalShell'
import AccountPage from '../portal/AccountPage'
import {PortalPage} from '../portal/pages'
import {worker} from '../portal/slices'
import WorkerProfile from './WorkerProfile'
import {CheckInPanel, workerRoutes} from '../work/worker'
import {Section, day, useRecord} from '../work/shared'
import {Notifications} from '../crops/weather'
import {Help, MyTicket} from '../support/Help'
import Messages from '../messaging/Messages'
import {Analytics} from '../work/analytics'
import {Ratings} from '../work/ratings'
import '../portal/portal.css'

const GROUPS = [
  ['', [['Overview', '/worker', LayoutDashboard], ['Messages', '/worker/messages', MessageSquare], ['Notifications', '/worker/notifications', Bell]]],
  ['Work', [['Schedule', '/worker/schedule', CalendarDays], ['Attendance', '/worker/attendance', ClipboardCheck], ['Leave', '/worker/leave', PlaneTakeoff], ['Wages', '/worker/wages', Wallet], ['Issues', '/worker/issues', CircleAlert]]],
  ['Employment', [['Requests', '/worker/requests', Mailbox], ['Find a farmer', '/worker/find-farmer', Search], ['Ratings', '/worker/ratings', Star], ['Analytics', '/worker/analytics', ChartNoAxesCombined]]],
  ['You', [['Profile and settings', '/worker/settings', UserRound], ['Help & support', '/worker/help', LifeBuoy]]]
]

function Overview() {
  const dispatch = useDispatch()
  const {data, loadError} = useSelector(s => s.worker)
  const job = useRecord('/worker/employment').data
  const tasks = useRecord('/worker/tasks').data
  useEffect(() => { dispatch(worker.load()) }, [])
  const live = (tasks?.tasks ?? []).filter(t => ['pending', 'in_progress'].includes(t.status))
  const invitations = (job?.requests ?? []).filter(r => r.status === 'pending' && r.direction === 'invitation')
  return <PortalPage title="Overview" about={job?.job ? `You work for ${job.job.farmer.name} at ₹${job.job.dailyWage} a day.` : 'Join a farm to receive work.'}>
    <div className="crops">
      {invitations.length > 0 && <p className="advisory">{invitations.length} farmer invitation(s) waiting. <Link to="/worker/requests">Answer</Link></p>}
      <CheckInPanel/>
      <Section title="Your tasks" action={<Link to="/worker/schedule">Open schedule</Link>}>
        {live.length ? <ul className="rows">{live.slice(0, 5).map(t => <li key={t.id}><span className="grow"><b>{t.title}</b><small>Due {day(t.deadline)} · {t.priority} priority</small></span></li>)}</ul> : <p className="empty">No tasks right now.</p>}
      </Section>
      <Section title="Your profile" action={<Link to="/worker/settings">Edit</Link>}>
        {loadError && <p className="formError" role="alert">{loadError}</p>}
        {!data?.profile ? !loadError && <p role="status">Loading…</p> : <dl className="facts">
          <dt>Skills</dt><dd>{data.profile.skills?.join(', ')}</dd><dt>Experience</dt><dd>{data.profile.experienceYears} year(s)</dd>
          <dt>Availability</dt><dd>{data.profile.availability}</dd><dt>Location</dt><dd>{data.location && `${data.location.villageTown}, ${data.location.district}, ${data.location.state}`}</dd>
        </dl>}
      </Section>
    </div>
  </PortalPage>
}

export default function WorkerPortal() {
  return <PortalShell home="/worker" groups={GROUPS}><Routes>
    <Route path="/worker" element={<Overview/>}/>
    <Route path="/worker/settings" element={<><WorkerProfile editing/><AccountPage/></>}/>
    <Route path="/worker/notifications" element={<Notifications/>}/>
    <Route path="/worker/messages/:userId?" element={<Messages base="/worker/messages"/>}/>
    {workerRoutes}
    <Route path="/worker/help" element={<Help base="/worker/help"/>}/>
    <Route path="/worker/help/tickets/:id" element={<MyTicket base="/worker/help"/>}/>
    <Route path="/worker/analytics" element={<Analytics/>}/>
    <Route path="/worker/ratings" element={<Ratings/>}/>
    <Route path="*" element={<Navigate replace to="/worker"/>}/>
  </Routes></PortalShell>
}
