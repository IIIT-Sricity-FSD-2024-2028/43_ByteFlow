import React from 'react'
import {Link,NavLink} from 'react-router-dom'
import {LayoutDashboard,Sprout,CloudSun,Package,ClipboardList,UsersRound,UserRoundCheck,CalendarDays,Wallet,ChartNoAxesCombined,CircleHelp} from 'lucide-react'
import {Logo} from '../components/Art'

const groups=[
  ['', [['Dashboard','',LayoutDashboard]]],
  ['Farm',[['Crops','crops',Sprout],['Weather','weather',CloudSun],['Inventory','inventory',Package]]],
  ['Work',[['Tasks','tasks',ClipboardList],['Team','team',UsersRound]]],
  ['Advisory',[['Supervision','supervision',UserRoundCheck],['Visits','visits',CalendarDays]]],
  ['Business',[['Finance','finance',Wallet],['Analytics','analytics',ChartNoAxesCombined]]]
]
export default function Sidebar({close}){
  return <nav aria-label="Farmer">
    <Link className="brand" onClick={close} to="/farmer"><Logo/></Link>
    {groups.map(([title,links])=><div key={title} className="group">{title&&<h3>{title}</h3>}
    {links.map(([name,path,Icon])=><NavLink key={name} onClick={close} end={!path} to={'/farmer'+(path?'/'+path:'')}><Icon/>{name}</NavLink>)}</div>)}
    <div className="group foot"><NavLink onClick={close} to="/help"><CircleHelp/>Help & support</NavLink></div>
  </nav>
}
