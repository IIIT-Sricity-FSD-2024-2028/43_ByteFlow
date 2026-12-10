import React from 'react'
import {useSelector} from 'react-redux'
import {Link} from 'react-router-dom'
import {Bell,CalendarDays,ClipboardList,CloudSun,ArrowUpRight,House,MapPin,Sprout,UsersRound} from 'lucide-react'
import {Landscape} from '../../components/Art'
import {Empty,Panel} from '../../components/ui'
import {useFarm} from '../farm/farm'
import {SupervisionSummary} from '../supervision/farmer'
import {useRecord} from '../staff/records'
import {day} from '../supervisor/labels'
import {sky} from '../crops/weather'
import {dates} from '../crops/shared'
import {money} from '../../utils/format'

const greeting=hour=>hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'

export function Hero(){
  const name=useSelector(s=>s.auth.user.name),farm=useFarm(),now=new Date()
  const weather=useRecord('/farmer/crops/weather').data,now_=weather?.forecast?.current
  return <section className="hero">
    <Landscape/>
    <div className="date"><CalendarDays size={16}/>{now.toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
    <h1>{greeting(now.getHours())}, {name.split(' ')[0]}!</h1>
    <Link to="/farmer/weather" className="conditions"><CloudSun className="sky" size={38} fill="#ffbc37"/><span>{now_?`${Math.round(now_.temperature)}°C · ${sky(now_.code)}${weather.forecast.stale?' (out of date)':''}${weather.hazards.length?` · ${weather.hazards[0].title}`:''}`:weather?'Weather unavailable right now':'Weather'}</span><ArrowUpRight size={16}/></Link>
    {farm.loaded&&<div className="details"><span><House size={16}/>{farm.name}</span>{farm.place&&<span><MapPin size={16}/>{farm.place}</span>}{farm.area&&<span><Sprout size={16}/>{farm.area}</span>}</div>}
  </section>
}
// Shared by the panels below; each shows its empty state until there is something real.
const useOverview=()=>useRecord('/farmer/crops/overview').data
const Lines=({items})=><ul className="dashList">{items.map(({key,to,title,note,late})=><li key={key}><Link to={to}><b>{title}</b><small className={late?'late':''}>{note}</small></Link></li>)}</ul>

export function Activities(){
  const work=(useOverview()?.plans??[]).flatMap(p=>p.activities.filter(a=>!a.done).map(a=>({...a,plan:p}))).sort((a,b)=>(a.start??'9999').localeCompare(b.start??'9999')).slice(0,4)
  if(!work.length)return <Empty icon={ClipboardList} title="No upcoming activities">Accepted crop timelines appear here.</Empty>
  return <Lines items={work.map(a=>({key:a.plan.id+a.id,to:`/farmer/crops/plans/${a.plan.id}`,title:a.title,late:a.overdue,note:`${a.plan.cropName} · ${a.overdue?'Overdue, ':''}${dates(a.start,a.end)}`}))}/>
}
export function Alerts(){
  const data=useOverview()
  const items=[...(data?.warnings??[]).map(w=>({key:'w'+w.id,to:'/farmer/weather/warnings',title:w.title,note:w.message,late:true})),
    ...(data?.notices??[]).filter(n=>!n.title.startsWith('Weather warning')).map(n=>({key:n.id,to:n.link??'/notifications',title:n.title,note:n.body}))].slice(0,4)
  if(!items.length)return <Empty icon={Bell} title="No alerts">New warnings and updates appear here.</Empty>
  return <Lines items={items}/>
}
export function Crops(){
  const plans=(useOverview()?.plans??[]).slice(0,4)
  if(!plans.length)return <Empty icon={Sprout} title="No crops recorded" to="/farmer/crops/plans/new" action="Plan a crop">Your crops appear here.</Empty>
  return <Lines items={plans.map(p=>({key:p.id,to:`/farmer/crops/plans/${p.id}`,title:`${p.cropName} · ${p.plotName}`,note:`${p.statusLabel} · ${p.stage} · sowing ${day(p.sowingDate)}`}))}/>
}
export function Workforce(){
  const staff=useRecord('/farmer/team').data?.staff??[]
  if(!staff.length)return <Empty icon={UsersRound} title="0 workers" to="/farmer/team/add" action="Find workers">Hired workers appear here.</Empty>
  return <Lines items={staff.slice(0,4).map(w=>({key:w.id,to:`/farmer/team/${w.workerId}`,title:w.worker.name,note:`${w.checkedIn?'Checked in today':'Not checked in'} · ${money(w.dailyWage)} a day`}))}/>
}
export function Totals(){
  const data=useRecord('/farmer/finance').data
  return <><div className="totals">{[['Income',data?.income],['Expenses',data?.expenses],['Net income',data?.net]].map(([label,value])=><div key={label}><small>{label}</small><strong>{money(value??0)}</strong></div>)}</div>
    <p className="totalsNote">{data?.lines.length?`${data.lines.length} transaction(s) recorded.`:'No transactions recorded.'}</p></>
}
export default function Dashboard(){
  return <><Hero/><div className="grid">
    <Panel title="Upcoming activities" to="/farmer/crops/timeline"><Activities/></Panel>
    <Panel title="Farm alerts" to="/notifications"><Alerts/></Panel>
    <Panel title="Crop overview" to="/farmer/crops"><Crops/></Panel>
    <Panel title="Workforce" to="/farmer/team" action="View team"><Workforce/></Panel>
  </div><Panel title="Financial overview" to="/farmer/finance"><Totals/></Panel><SupervisionSummary/></>
}
