import React,{useState,useEffect} from 'react'
import {useDispatch,useSelector} from 'react-redux'
import {Routes,Route,Link,Navigate,useLocation,useParams,generatePath} from 'react-router-dom'
import Sidebar from '../layout/Sidebar'
import Header from '../layout/Header'
import ShellDialog from '../layout/ShellDialog'
import AnimatedFarmBackground from '../components/AnimatedFarmBackground'
import {Dialog,Feedback} from '../components/ui'
import Dashboard from '../features/dashboard/Dashboard'
import {legacy} from './routes'
import AccountPage from '../features/portal/AccountPage'
import AuthPage from '../features/auth/AuthPage'
import ForgotPassword from '../features/auth/ForgotPassword'
import StaffPortal from '../features/staff/StaffPortal'
import SupervisorPortal from '../features/supervisor/SupervisorPortal'
import WorkerPortal from '../features/worker/WorkerPortal'
import WorkerProfile from '../features/worker/WorkerProfile'
import Onboarding from '../features/onboarding/Onboarding'
import SetupShell from '../features/onboarding/SetupShell'
import {loadOnboarding} from '../features/onboarding/onboardingSlice'
import {supervisionRoutes} from '../features/supervision/farmer'
import {cropRoutes} from '../features/crops/farmer'
import {weatherRoutes,Notifications} from '../features/crops/weather'
import {Help, MyTicket} from '../features/support/Help'
import Messages from '../features/messaging/Messages'
import {Analytics} from '../features/work/analytics'
import {Ratings} from '../features/work/ratings'
import {teamRoutes} from '../features/work/farmer-team'
import {workRoutes} from '../features/work/farmer-work'
import {logout,restore} from '../features/auth/authSlice'
import {homeFor,isFarmerReady,isVerifiedSupervisor} from '../features/auth/roles'

function Legacy({to}){
  const params=useParams(),{search}=useLocation()
  const [path,query]=to.split('?')
  return <Navigate replace to={generatePath(path,params)+(query?'?'+query:search)}/>
}
// Nothing protected renders until the server has confirmed who is signed in.
export default function App(){
  const dispatch=useDispatch(),{status,user,left}=useSelector(s=>s.auth)
  const location=useLocation()
  useEffect(()=>{
    // Another tab may have signed out or switched accounts.
    const check=()=>{dispatch(restore())}
    check()
    window.addEventListener('focus',check)
    return()=>window.removeEventListener('focus',check)
  },[dispatch])
  if(status==='restoring')return <main className="statusPage" id="content" aria-busy="true"><p>Loading FarmOps…</p></main>
  if(status==='unreachable')return <main className="statusPage" id="content"><p role="alert">Cannot reach the FarmOps server.</p><button className="outlined" onClick={()=>dispatch(restore())}>Try again</button></main>
  if(!user)return <Routes>
    <Route path="/login" element={<AuthPage key="login" mode="login"/>}/>
    <Route path="/register" element={<AuthPage key="register" mode="register"/>}/>
    <Route path="/forgot-password" element={<ForgotPassword/>}/>
    <Route path="*" element={<Navigate replace to="/login" state={left?null:{from:location.pathname+location.search}}/>}/>
  </Routes>
  const home=homeFor(user)
  // After signing in, return to the page first asked for if this account may open it.
  if(['/login','/register','/forgot-password'].includes(location.pathname)){
    const from=location.state?.from
    return <Navigate replace to={isFarmerReady(user)&&from&&from!=='/'?from:home}/>
  }
  if(isFarmerReady(user))return <FarmerApp key={user.id}/>
  // A farmer still onboarding can reach only the setup screens for their stage.
  if(user.role==='Farmer')return <SetupShell key={user.id}><Routes>
    <Route path="/farmer/setup" element={<Onboarding/>}/>
    {user.farmerProfileCompleted&&supervisionRoutes}
    <Route path="/help" element={<Help base="/help"/>}/>
    <Route path="/help/tickets/:id" element={<MyTicket base="/help"/>}/>
    <Route path="*" element={<Navigate replace to={home}/>}/>
  </Routes></SetupShell>
  if(user.role==='Worker')return user.profileCompleted?<WorkerPortal key={user.id}/>:<SetupShell key={user.id}><Routes>
    <Route path="/worker/setup" element={<WorkerProfile/>}/>
    <Route path="*" element={<Navigate replace to={home}/>}/>
  </Routes></SetupShell>
  if(user.role==='Supervisor')return <SupervisorPortal key={user.id} verified={isVerifiedSupervisor(user)}/>
  return <StaffPortal key={user.id}/>
}
function FarmerApp(){
  const dispatch=useDispatch()
  const readOnly=useSelector(s=>s.auth.user.farmReadOnly)
  const [mode,open]=useState(null),[toast,notify]=useState('')
  const {pathname}=useLocation()
  useEffect(()=>{open(null);window.scrollTo(0,0)},[pathname])
  useEffect(()=>{if(pathname==='/farmer')document.title='Farmer Dashboard · FarmOps'},[pathname])
  useEffect(()=>{if(toast){const timer=setTimeout(()=>notify(''),3200);return()=>clearTimeout(timer)}},[toast])
  useEffect(()=>{dispatch(loadOnboarding())},[dispatch])
  const close=()=>open(null)
  return <div className="authenticatedApp"><AnimatedFarmBackground/><a className="skip" href="#content">Skip to content</a><aside><Sidebar/></aside><div className="workspace"><Header open={open} signOut={()=>open('Sign out')}/><main id="content">
    {readOnly&&<div className="page readOnly"><p className="warning banner" role="status"><b>Read-only:</b> your supervision term has ended. <Link to="/farmer/supervision">Renew to continue farm work</Link>.</p></div>}
    <Routes>
      <Route path="/" element={<Navigate replace to="/farmer"/>}/>
      <Route path="/farmer" element={<Dashboard/>}/>
      <Route path="/farmer/setup" element={<Onboarding/>}/>
      {supervisionRoutes}
      {cropRoutes}
      {weatherRoutes}
      {teamRoutes}
      {workRoutes}
      <Route path="/notifications" element={<Notifications/>}/>
      <Route path="/help" element={<Help base="/help"/>}/>
      <Route path="/help/tickets/:id" element={<MyTicket base="/help"/>}/>
      <Route path="/farmer/analytics" element={<Analytics/>}/>
      <Route path="/farmer/ratings" element={<Ratings/>}/>
      <Route path="/messages/:userId?" element={<Messages base="/messages"/>}/>
      <Route path="/account" element={<AccountPage links={[['Farm profile and location','/farmer/setup'],['Land and soil','/farmer/crops/land'],['Subscription','/farmer/supervision/my-plans'],['Ratings','/farmer/ratings']]}/>}/>
      {Object.entries(legacy).map(([from,to])=><Route key={from} path={from} element={<Legacy to={to}/>}/>)}
      <Route path="*" element={<div className="page"><h1>Page not found</h1><p className="about">That address doesn’t match a farmer page.</p><Link className="outlined" to="/farmer">Back to dashboard</Link></div>}/>
    </Routes></main></div>
    {mode&&<Dialog key={mode} title={mode} onClose={close} drawer={mode==='Navigation'}><ShellDialog mode={mode} open={open} close={close} signedOut={()=>dispatch(logout()).unwrap().catch(e=>{close();notify('Sign out failed: '+e.message)})}/></Dialog>}
    <Feedback text={toast}/></div>
}
