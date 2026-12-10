import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Link, NavLink, useLocation} from 'react-router-dom'
import {LogOut, Menu} from 'lucide-react'
import {Logo} from '../../components/Art'
import {Dialog} from '../../components/ui'
import {logout} from '../auth/authSlice'
import {roleLabels} from '../auth/roles'
import Unread from '../messaging/Unread'
import AnimatedFarmBackground from '../../components/AnimatedFarmBackground'

// groups: [[heading, [[label, path, Icon]]]]
function Nav({label, home, groups, close}) {
  return <nav aria-label={label}>
    <Link className="brand" onClick={close} to={home}><Logo/></Link>
    {groups.map(([title, links]) => <div key={title} className="group">{title && <h3>{title}</h3>}
      {links.map(([name, path, Icon]) => <NavLink key={path} end={path === home} onClick={close} to={path}><Icon/>{name}{/\/(messages|chat)$/.test(path) && <Unread kind="messages"/>}{path.endsWith('/notifications') && <Unread kind="notifications"/>}</NavLink>)}</div>)}
  </nav>
}

// The shared frame for the Worker, Supervisor and staff portals.
export default function PortalShell({home, groups, children}) {
  const dispatch = useDispatch()
  const user = useSelector(s => s.auth.user)
  const {pathname} = useLocation()
  const [menu, setMenu] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => { setMenu(false); window.scrollTo(0, 0) }, [pathname])
  const label = roleLabels[user.role]
  return <div className="authenticatedApp"><AnimatedFarmBackground/><a className="skip" href="#content">Skip to content</a>
    <aside><Nav label={label} home={home} groups={groups}/></aside>
    <div className="workspace">
      <header>
        <button className="hamburger" onClick={() => setMenu(true)} aria-label="Open navigation"><Menu/></button>
        <p className="who">{user.name}<small>{label}</small></p>
        <button className="outlined" onClick={() => dispatch(logout()).unwrap().catch(e => setError(e.message))}><LogOut size={18}/>Sign out</button>
      </header>
      <main id="content">{error && <p className="formError" role="alert">{error}</p>}{children}</main>
    </div>
    {menu && <Dialog title="Navigation" drawer onClose={() => setMenu(false)}><Nav label={label} home={home} groups={groups} close={() => setMenu(false)}/></Dialog>}
  </div>
}
