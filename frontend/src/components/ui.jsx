import React,{useEffect,useRef} from 'react'
import {Link} from 'react-router-dom'
import {ArrowRight,X,Check} from 'lucide-react'

export function Panel({title,to,action='View all',children,extra}){
  return <section className="panel"><div className="panelHead"><h2>{title}</h2>{extra || <Link className="more" to={to} aria-label={action+' · '+title}>{action}<ArrowRight size={16}/></Link>}</div>{children}</section>
}
// Said plainly when there is nothing to show, with a way forward only where one exists.
export function Empty({icon:Icon,title,children,to,action}){
  return <div className="emptyState"><span aria-hidden="true"><Icon size={24}/></span><b>{title}</b>{children&&<p>{children}</p>}
    {to&&<Link className="outlined" to={to}>{action}</Link>}</div>
}
export function Dialog({title,onClose,children,drawer=false}){
  const ref=useRef()
  useEffect(()=>{
    const el=ref.current
    el.showModal()
    return ()=>el.close()
  },[])
  return <dialog ref={ref} className={drawer?'drawer':''} aria-label={title} onCancel={onClose}
    onClick={e=>{if(e.target===ref.current) onClose()}}>
    <div className="inner"><div className="dialogTitle"><h2>{title}</h2><button aria-label="Close" onClick={onClose}><X/></button></div>{children}</div>
  </dialog>
}
export function Feedback({text}){return <div role="status">{text&&<div className="toast"><Check/>{text}</div>}</div>}
export function Rows({items}){
  return <div>{items.map(([key,val],i)=><div key={i} className="pair"><span>{key}</span><b>{val}</b></div>)}</div>
}
