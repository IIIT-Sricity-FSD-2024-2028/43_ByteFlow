import React,{useState,useEffect,useRef} from 'react'
import {useLocation} from 'react-router-dom'

// Small dropdown: closes on navigation, outside click and Escape.
export default function Dropdown({label,className,trigger,children}){
  const [shown,show]=useState(false),box=useRef()
  const {pathname,search}=useLocation()
  useEffect(()=>show(false),[pathname,search])
  useEffect(()=>{
    if(!shown)return
    const away=e=>{if(!box.current.contains(e.target))show(false)}
    const esc=e=>{if(e.key==='Escape'){show(false);box.current.querySelector('button').focus()}}
    document.addEventListener('pointerdown',away);document.addEventListener('keydown',esc)
    return()=>{document.removeEventListener('pointerdown',away);document.removeEventListener('keydown',esc)}
  },[shown])
  return <div className="menuWrap" ref={box}>
    <button className={className} aria-label={label} aria-expanded={shown} onClick={()=>show(!shown)}>{trigger}</button>
    {shown&&<div className="menu" onClick={e=>{if(e.target.closest('a,button'))show(false)}}>{children}</div>}
  </div>
}
