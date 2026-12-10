import React from 'react'

export function Logo(){
  return <span className="logo"><svg width="39" height="39" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#ffbc37"/>
    <clipPath id="disc"><circle cx="20" cy="20" r="20"/></clipPath>
    <g clipPath="url(#disc)" stroke="#fff3d6" strokeWidth="1.6">
    <path d="M-2 30Q17 19 44 15V44H0Z" fill="#102f28"/>
    <path d="M-2 17Q26 21 42 33L41 44H-2Z" fill="#287455"/>
    <path d="M-2 39Q17 27 43 25V44H0Z" fill="#102f28"/></g></svg>FarmOps</span>
}
// The account's initials; FarmOps holds no profile pictures.
export function Avatar({name=''}){
  const initials=name.trim().split(/\s+/).slice(0,2).map(word=>word[0]).join('').toUpperCase()
  return <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="20" fill="#ffcd72"/>
    <text x="20" y="25.5" textAnchor="middle" fontSize="15" fontWeight="700" fill="#102f28">{initials}</text></svg>
}
export function Landscape(){
  return <svg className="landscape" viewBox="0 0 780 222" preserveAspectRatio="xMaxYMax meet" aria-hidden="true">
    <defs>
      <g id="pine"><path fill="#204936" d="M0 1Q-26 0 0-85Q26 0 0 1"/><path d="M0-63V5" stroke="#102f28" strokeWidth="3"/><path d="M0-75Q15-9 0-6" fill="#377751"/></g>
      <g id="bush"><circle r="24" fill="#2b6948"/><path d="M0 24V-12m0 21 14-16M0 4-13-9" stroke="#143c2d" strokeWidth="3"/></g>
      <g id="bird"><path d="M0 0Q8 0 12 7Q15 0 25-2" fill="none" stroke="#153c31" strokeWidth="2.6" strokeLinecap="round"/></g>
      <g id="corn"><path fill="#133e2e" d="M1 0Q-1-48-13-84Q5-69 6-30Q12-63 40-70Q14-43 5 0M3-9Q-12-57-47-48Q-17-42 3 0"/></g>
    </defs>
    <circle cx="534" cy="103" r="82" fill="#ffbc37"/>
    {[0,1,2,3,4].map(i=><rect key={i} x="446" y={95+i*9} width="180" height={1.8+i*.5} fill="#fff3d6"/>)}
    <g fill="#fffdf1">
      <path d="M208 87q9-18 32-16q32-49 76-8q19-9 35 8q25-2 32 16Z M264 93h137v3H264Z"/>
      <path d="M588 62q6-13 26-12q15-22 33-15q28-46 64 1q18-2 24 12q26-3 38 14Z M618 68h80v3h-80Z"/>
    </g>
    <use href="#bird" transform="translate(353 46) scale(.8)"/><use href="#bird" x="388" y="31"/><use href="#bird" transform="translate(425 52) scale(.62)"/>
    <path fill="#c9d485" d="M81 194Q242 113 343 134Q442 95 585 128Q709 98 780 91V222H81Z"/>
    <path fill="#89ad55" d="M94 207Q211 123 409 147Q551 148 780 105V222H94Z"/>
    <path fill="#39774b" d="M164 197Q290 144 442 149Q658 114 780 126V222H164Z"/>
    <use href="#pine" transform="translate(401 147) scale(.57)"/><use href="#pine" transform="translate(422 148) scale(.88)"/>
    <use href="#bush" transform="translate(436 142) scale(.65)"/>
    <g stroke="#153a2b" strokeWidth="3" fill="none"><path d="M643 141 660 54 677 141M649 111H671L654 84H666L649 111M649 112 676 139M671 112 644 139"/></g>
    <g transform="translate(660 54)" fill="#153a2b">{Array.from({length:12},(_,i)=><path key={i} transform={'rotate('+i*30+')'} d="M0-3 -2-20 -5-38 7-36 2-20Z"/>)}<circle r="5" fill="#ed512f"/></g>
    <path d="M562 144V87H607V144" fill="#fff8dc"/><path fill="#16382d" d="M558 88Q585 42 611 88Z"/>
    {[96,105,114,123,132].map(y=><path key={y} d={'M562 '+y+'h45'} stroke="#759479" strokeWidth="2"/>)}
    <path d="M451 150V110L493 77L538 109V150" fill="#ee542e"/>
    <path d="M536 109H573V147H536" fill="#b33821"/>
    <path d="M441 111L493 70H545L580 110H535L493 80L452 111Z" fill="#13372b"/>
    <path d="M455 109L493 80L532 109Z" fill="#fff6d9"/><circle cx="493" cy="96" r="6" fill="#16382d"/>
    {Array.from({length:13},(_,i)=><path key={i} d={'M'+(455+i*6.4)+' 112v37'} stroke="#be3c24" strokeWidth="1.5"/>)}
    <path d="M475 149V116H511V149Z" fill="#14392f" stroke="#ffefcc" strokeWidth="4"/>
    <path d="M476 117L511 149M510 117L475 149" stroke="#ffefcc" strokeWidth="2.5"/>
    <use href="#pine" transform="translate(724 146) scale(1.25)"/><use href="#pine" transform="translate(754 141) scale(1.55)"/>
    <use href="#bush" x="698" y="143"/><use href="#bush" x="771" y="138"/>
    <path fill="#f0b73f" d="M0 222Q245 133 480 148Q659 133 780 148V222Z"/>
    <path fill="#fcda65" d="M43 222Q266 145 489 150Q312 157 106 222M178 222Q352 154 490 150Q374 162 247 222M319 222Q410 159 502 150Q432 162 382 222"/>
    <path fill="#a8c748" d="M385 222Q501 136 780 145V222Z"/>
    <path fill="#27714c" d="M383 222Q474 154 667 146Q509 161 444 222M486 222Q568 156 780 149V153Q603 167 538 222M597 222Q676 168 780 165V175Q710 181 656 222M714 222Q753 199 780 195V222"/>
    <path fill="#528b43" d="M0 222Q184 166 377 197L547 222Z"/>
    <path fill="#153e2f" d="M0 222Q170 187 349 222M285 222Q355 198 456 222M577 222Q725 184 780 182V222"/>
    {[623,660,699,725,754,779].map((x,i)=><use href="#corn" key={x} transform={'translate('+x+' 229) scale('+(0.4+i*.14)+')'}/>)}
  </svg>
}
