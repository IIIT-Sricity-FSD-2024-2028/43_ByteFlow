import React, {useEffect,useRef,useState} from 'react'
import {Link} from 'react-router-dom'
import {draw} from './scene'
import styles from './style.css?inline'

const stops=[0,1,2,3.65,4.65,5.65]
const titles=['Start','Crop planning','Supervision','Field work','Weather','Get started']
const copy=[
 ['WHAT’S NEXT','ON THE FARM?', 'Plan crops, coordinate field work and track daily tasks with your supervisor and crew.'],
 ['PLAN THE','CROP.', 'Choose a sowing date to check the season. See how soil, water and crop rotation affect your plan before you send it for review.'],
 ['REVIEW IT','TOGETHER.', 'Your supervisor can edit the activity timeline or request changes. Accept the plan when it’s ready, or send it back for another look.'],
 ['PUT THE PLAN','TO WORK.', 'Assign irrigation to a worker. They can check in, complete the job and send you a report to review.'],
 ['WATCH THE','WEATHER.', 'Check the forecast for your farm. Supervisors can review weather risks across their farms and send a warning to growers.'],
 ['GET YOUR FARM','IN SYNC.', 'Register as a farmer, supervisor or worker. Each role has its own dashboard for the work ahead.']
]
function ScrollStamp({current, jump}) {
 const last=current===titles.length-1
 const target=last?0:current+1
 return <button className="explore" aria-label={last?'Back to start':'Scroll to explore: '+titles[target]}
   onClick={()=>jump(target)}>
   <svg viewBox="0 0 100 100" aria-hidden="true" fill="none" stroke="currentColor">
    <defs><path id="stamp-path" d="M50 87a37 37 0 1 1 0-74a37 37 0 1 1 0 74"/></defs>
    <circle cx="50" cy="50" r="48" fill="var(--cream)" strokeWidth="2.5"/>
    <circle cx="50" cy="50" r="30" strokeWidth="1.4"/>
    <g className="inscription" fill="currentColor" stroke="none">
     <text textAnchor="middle"><textPath href="#stamp-path" startOffset="50%" textLength="196" lengthAdjust="spacing">
      {last?'BACK TO START':'SCROLL TO EXPLORE'}
     </textPath></text>
     <path d="M50 82l1.7 5.2L57 89l-5.3 1.7L50 96l-1.7-5.3L43 89l5.3-1.8Z"/>
    </g>
    <g transform={last?'rotate(180 50 50)':undefined}>
     <path className="pointer" d="M50 34v31m-13-13 13 13 13-13" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
   </svg>
 </button>
}

export default function Landing(){
 const canvas=useRef(null),stage=useRef(null),go=useRef(()=>{})
 const [current,setCurrent]=useState(0)
 useEffect(()=>{
  let animation,settle,frame,locked=false,last=0,landed=0,unit=innerHeight
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const root=stage.current
  const previousTitle=document.title, previousHeight=document.body.style.height
  document.title='FarmOps | Plan and track farm work'
  function paint(){
   const y=Math.max(0,Math.min(stops.at(-1),scrollY/unit))
   let i=0
   while(i<stops.length-2&&y>=stops[i+1])i++
   const progress=i+(y-stops[i])/(stops[i+1]-stops[i])
   const active=Math.round(progress)
   last=progress;setCurrent(active)
   const t=reduced.matches?active:progress
   draw(canvas.current,t)
   root.dataset.step=active
   root.querySelectorAll('.stop').forEach((el,j)=>{
    const offset=j-t,opacity=Math.max(0,1-Math.abs(offset)*2.14)
    el.style.opacity=opacity
    el.style.transform='translateY('+offset*85+'px) rotate('+((j===1||j===4)?offset*6:0)+'deg)'
    el.inert=j!==active || opacity<.94
    el.style.visibility=opacity?'visible':'hidden'
   })
  }
  function cancel(){clearTimeout(settle);cancelAnimationFrame(animation);locked=false}
  function jump(index,snap=false){
   cancel();const target=stops[Math.min(5,Math.max(0,index))]*unit,origin=scrollY
   const begin=performance.now(),duration=reduced.matches?0:snap?380:Math.min(2350,700+Math.abs(origin-target)/unit*400)
   locked=true
   function step(now){
    const t=duration?Math.min(1,(now-begin)/duration):1
    scrollTo(0,origin+(target-origin)*t*t*(3-2*t))
    if(t<1)animation=requestAnimationFrame(step)
    else {locked=false;paint();landed=Math.round(last)}
   }
   animation=requestAnimationFrame(step)
  }
  go.current=jump
  function onScroll(){
   cancelAnimationFrame(frame);frame=requestAnimationFrame(paint)
   if(locked)return
   clearTimeout(settle)
   settle=setTimeout(()=>{
    let destination=Math.round(last)
    const delta=scrollY-stops[landed]*unit
    if(destination===landed && Math.abs(delta)>Math.min(65,unit*.1)){
     destination=Math.min(stops.length-1,Math.max(0,landed+Math.sign(delta)))
    }
    if(Math.abs(scrollY-stops[destination]*unit)>1)jump(destination,true)
    else landed=destination
   },170)
  }
  function resize(){
   if(unit===innerHeight && innerWidth===Number(canvas.current.dataset.width))return
   canvas.current.dataset.width=String(innerWidth)
   cancel();unit=innerHeight;document.body.style.height=(unit*6.65)+'px'
   landed=Math.round(last);scrollTo(0,stops[landed]*unit);paint()
  }
  function keys(e){
   if(e.target.closest('input,textarea,select,button')||e.metaKey||e.ctrlKey||e.altKey)return
   const i=Math.round(last),dest={ArrowDown:i+1,ArrowUp:i-1,PageDown:i+1,PageUp:i-1,Home:0,End:5,' ':i+(e.shiftKey?-1:1)}[e.key]
   if(dest!==undefined){e.preventDefault();jump(dest)}
  }
  function interrupt(){
   if(!locked)return
   cancel()
   onScroll()
  }
  document.fonts.ready.then(()=>{if(canvas.current)paint()})
  resize()
  const events={scroll:onScroll,resize,keydown:keys,wheel:interrupt,touchstart:interrupt,pointerdown:interrupt}
  for(const [name,handler] of Object.entries(events))window.addEventListener(name,handler)
  return ()=>{document.title=previousTitle;document.body.style.height=previousHeight;cancel();cancelAnimationFrame(frame);for(const [name,handler] of Object.entries(events))window.removeEventListener(name,handler)}
 },[])
 return <main ref={stage}><style>{styles}</style>
  <canvas ref={canvas} aria-hidden="true"/>
  <header>
   <button className="brand" aria-label="FarmOps home" onClick={()=>go.current(0)}>
    <span className="mark" aria-hidden="true"><i/><i/><i/></span>FarmOps
   </button>
   <nav>{titles.slice(1,5).map((name,i)=><button key={name} aria-current={current===i+1?'step':undefined} onClick={()=>go.current(i+1)}>{name}</button>)}</nav>
   <Link className="login" to="/login">Log in</Link>
  </header>
  {copy.map(([a,b,body],i)=><section key={a} className={'stop copy scene'+i}>
   {i===0?<h1>{a}<br/>{b}</h1>:<h2>{a}<br/>{b}</h2>}
   <p>{body}</p>
   <Link className="primary" to="/register">{i===5?'Create an account':'Get started'}</Link>
  </section>)}
  <ScrollStamp current={current} jump={index=>go.current(index)}/>
  <div className="steps" role="navigation" aria-label="Page sections">
   {titles.map((name,i)=><button key={name} aria-label={name} title={name}
    aria-current={current===i?'step':undefined} onClick={()=>go.current(i)}><i/></button>)}
  </div>
 </main>
}
