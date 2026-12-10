import React, {useEffect, useRef} from 'react'

const birds = ['birdOne', 'birdTwo', 'birdThree', 'birdFour']
const stalks = ['stalkOne', 'stalkTwo', 'stalkThree', 'stalkFour', 'stalkFive', 'stalkSix']

export default function AnimatedFarmBackground() {
  const background = useRef(null)
  useEffect(() => {
    const updateVisibility = () => background.current?.classList.toggle('isPaused', document.hidden)
    updateVisibility()
    document.addEventListener('visibilitychange', updateVisibility)
    return () => document.removeEventListener('visibilitychange', updateVisibility)
  }, [])

  return <div ref={background} className="animatedFarmBackground" aria-hidden="true">
    <span className="farmSunlight">
      <svg className="farmSunRays" viewBox="0 0 160 160" focusable="false">
        <g stroke="#e9b94e" strokeWidth="4" strokeLinecap="round">
          <path d="M80 5v16M80 139v16M5 80h16M139 80h16M27 27l12 12M121 121l12 12M133 27l-12 12M39 121l-12 12"/>
        </g>
        <circle cx="80" cy="80" r="44" fill="#ffca55"/>
        <circle cx="80" cy="80" r="33" fill="#ffdb78"/>
      </svg>
    </span>
    <div className="farmCloud cloudOne"><svg viewBox="0 0 150 54" focusable="false"><path d="M14 42h119a17 17 0 0 0 0-34 25 25 0 0 0-47-1 24 24 0 0 0-45 8 14 14 0 0 0-27 10 14 14 0 0 0 0 17Z"/></svg></div>
    <div className="farmCloud cloudTwo"><svg viewBox="0 0 150 54" focusable="false"><path d="M14 42h119a17 17 0 0 0 0-34 25 25 0 0 0-47-1 24 24 0 0 0-45 8 14 14 0 0 0-27 10 14 14 0 0 0 0 17Z"/></svg></div>
    <div className="farmCloud cloudThree"><svg viewBox="0 0 150 54" focusable="false"><path d="M14 42h119a17 17 0 0 0 0-34 25 25 0 0 0-47-1 24 24 0 0 0-45 8 14 14 0 0 0-27 10 14 14 0 0 0 0 17Z"/></svg></div>
    <div className="farmBirds">
      {birds.map(name => <span className={`farmBird ${name}`} key={name}>
        <svg viewBox="0 0 40 24" focusable="false">
          <path d="M2 14Q10 3 19 13Q27 2 38 11Q28 9 20 18Q11 9 2 14Z"/>
        </svg>
      </span>)}
    </div>
    <svg className="farmWindmill" viewBox="0 0 100 180" focusable="false">
      <path d="M44 58h12l9 112H35Z" fill="#f3e8c9" stroke="#647b51" strokeWidth="3"/>
      <path d="M39 86h22M37 111h26M35 137h30" stroke="#b48b48" strokeWidth="3"/>
      <g className="windmillBlades" fill="#fff3d6" stroke="#526c47" strokeWidth="2">
        <path d="M48 51 44 5Q50 0 56 5L52 51ZM49 51 5 61Q1 56 4 50L48 46ZM51 51 95 39Q100 43 97 50L53 56ZM50 53 62 97Q57 102 51 99L46 55Z"/>
        <circle cx="50" cy="52" r="7" fill="#ed512f"/>
      </g>
    </svg>
    <div className="farmFields">
      <svg className="farmField fieldHorizon" viewBox="0 0 1440 320" preserveAspectRatio="none" focusable="false">
        <path d="M0 180Q200 100 390 156T790 150Q1040 90 1215 142T1440 114V320H0Z"/>
        <path className="fieldRow" d="M0 218Q220 142 420 187T840 181Q1080 128 1270 171T1440 147"/>
      </svg>
      <svg className="farmField fieldBack" viewBox="0 0 1440 320" preserveAspectRatio="none" focusable="false">
        <path d="M0 166C220 112 366 134 560 190s386 62 540 8 236-58 340-20v142H0Z"/>
        <path className="fieldRow" d="M0 208c230-52 392-34 578 16s356 52 516 2 242-48 346-16"/>
        <path className="fieldRow" d="M0 246c230-50 398-32 582 16s354 48 514 0 244-48 344-18"/>
      </svg>
      <svg className="farmField fieldFront" viewBox="0 0 1440 320" preserveAspectRatio="none" focusable="false">
        <path d="M0 238c208-38 374-26 552 22s364 48 534 0 250-40 378-8v68H0Z"/>
        <path className="fieldRow" d="M0 272c216-36 382-24 558 20s360 42 532-2 250-38 374-8"/>
      </svg>
      <svg className="farmTractor" viewBox="0 0 120 64" focusable="false">
        <circle cx="35" cy="49" r="13" fill="#263d30"/><circle cx="35" cy="49" r="6" fill="#e6c565"/>
        <circle cx="88" cy="50" r="9" fill="#263d30"/><circle cx="88" cy="50" r="4" fill="#e6c565"/>
        <path d="M23 41h70l8 7H20ZM43 20h30l8 21H39Z" fill="#61794b" stroke="#263d30" strokeWidth="3"/>
        <path d="M48 23h21v15H45ZM76 30h12l4 11H79Z" fill="#f3e8c9" stroke="#263d30" strokeWidth="2"/>
        <path d="M54 19V9h5v10M85 28h8v4h-8" fill="none" stroke="#263d30" strokeWidth="3" strokeLinecap="round"/>
        <path d="M20 40h-7" stroke="#ed512f" strokeWidth="4" strokeLinecap="round"/>
      </svg>
    </div>
    <svg className="farmBarn" viewBox="0 0 100 72" focusable="false">
      <path d="M8 32 50 5l42 27v37H8Z" fill="#d85336" stroke="#573d2f" strokeWidth="3"/>
      <path d="M4 33 50 2l46 31H82L50 12 18 33Z" fill="#473e31"/>
      <path d="M39 69V42h22v27Z" fill="#f3e8c9" stroke="#573d2f" strokeWidth="3"/>
      <path d="M42 45h16v24H42ZM17 41h14v14H17ZM69 41h14v14H69Z" fill="#f1cd70" stroke="#573d2f" strokeWidth="2"/>
      <path d="M50 45v24" stroke="#573d2f" strokeWidth="2"/>
    </svg>
    {stalks.map(name => <span className={`farmCrop ${name}`} key={name}>
      <svg viewBox="0 0 48 110" focusable="false">
        <path d="M25 108Q24 62 23 14M24 72Q7 50 4 40Q22 48 24 65M25 88Q41 66 44 55Q28 63 25 81" fill="none" stroke="#61794b" strokeWidth="4" strokeLinecap="round"/>
        <path d="M23 17V4M19 11l4-7 4 7" fill="none" stroke="#c89d42" strokeWidth="4" strokeLinecap="round"/>
      </svg>
    </span>)}
    <span className="farmButterfly butterflyOne"><svg viewBox="0 0 36 24" focusable="false"><path d="M17 11Q6-2 3 6q-2 8 13 8M19 11Q30-2 33 6q2 8-13 8" fill="#edc85d" stroke="#795b34" strokeWidth="1.5"/><path d="M18 10v10M18 10l-4-5m4 5 4-5" fill="none" stroke="#795b34" strokeWidth="1.5" strokeLinecap="round"/></svg></span>
    <span className="farmButterfly butterflyTwo"><svg viewBox="0 0 36 24" focusable="false"><path d="M17 11Q6-2 3 6q-2 8 13 8M19 11Q30-2 33 6q2 8-13 8" fill="#edc85d" stroke="#795b34" strokeWidth="1.5"/><path d="M18 10v10M18 10l-4-5m4 5 4-5" fill="none" stroke="#795b34" strokeWidth="1.5" strokeLinecap="round"/></svg></span>
    <span className="farmPollen pollenOne"/>
    <span className="farmPollen pollenTwo"/>
    <span className="farmPollen pollenThree"/>
    <span className="farmPollen pollenFour"/>
    <span className="farmPollen pollenFive"/>
  </div>
}
