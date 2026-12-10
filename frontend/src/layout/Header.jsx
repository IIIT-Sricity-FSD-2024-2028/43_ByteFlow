import React from 'react'
import {useSelector} from 'react-redux'
import {Link} from 'react-router-dom'
import {Menu,ClipboardList,UserRoundCheck,Bell,MessageSquare,ChevronDown,Plus,House,LogOut,Settings,Star,Sprout,CloudSun,FlaskConical} from 'lucide-react'
import Unread from '../features/messaging/Unread'
import {Avatar} from '../components/Art'
import Dropdown from '../components/Dropdown'
import {useFarm} from '../features/farm/farm'

// Only actions that work today.
const quickActions=[
  ['Plan a crop','/farmer/crops/plans/new',Sprout],
  ['Create a task','/farmer/tasks',ClipboardList],
  ['Record a transaction','/farmer/finance',ClipboardList],
  ['Add soil test','/farmer/crops/land',FlaskConical],
  ['Check weather','/farmer/weather',CloudSun],
  ['Find a supervisor','/farmer/supervision/find',UserRoundCheck],
  ['My requests','/farmer/supervision/my-plans',ClipboardList],
  ['Edit farm profile','/farmer/setup',House]
]
export default function Header({open,signOut}){
  const farm=useFarm(),name=useSelector(s=>s.auth.user.name)
  return <header>
    <button className="hamburger" onClick={()=>open('Navigation')} aria-label="Open navigation"><Menu/></button>
    <button className="farm" onClick={()=>open('Farm details')}><House size={20}/>{farm.name}<ChevronDown size={16}/></button>
    <div className="tools">
      <Dropdown label="Quick actions" className="primary quick" trigger={<><Plus size={19}/><span>Quick actions</span><ChevronDown size={15}/></>}>
        {quickActions.map(([label,to,Icon])=><Link key={label} to={to}><Icon size={18}/>{label}</Link>)}
      </Dropdown>
      <Link to="/messages" aria-label="Messages"><MessageSquare/><Unread kind="messages"/></Link>
      <Link to="/notifications" aria-label="Notifications"><Bell/><Unread kind="notifications"/></Link>
      <Dropdown label="My account" className="profile" trigger={<><Avatar name={name}/><span>{name}<small>Farmer</small></span><ChevronDown size={16}/></>}>
        <Link to="/account"><Settings size={18}/>Profile and settings</Link>
        <Link to="/messages"><MessageSquare size={18}/>Messages</Link>
        <Link to="/farmer/ratings"><Star size={18}/>Ratings</Link>
        <button onClick={signOut}><LogOut size={18}/>Sign out</button>
      </Dropdown>
    </div>
  </header>
}
