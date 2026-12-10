// The three plans side by side. Presentation only: prices, places and rules come from the server.
import React, {useEffect} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Check} from 'lucide-react'
import {loadOnboarding} from '../onboarding/onboardingSlice'
import {money} from '../../utils/format'

const SEATS = 3

export default function PlanCards({plans, value, onChange}) {
  const dispatch = useDispatch()
  const farm = useSelector(s => s.onboarding.data?.profile)
  useEffect(() => { dispatch(loadOnboarding()) }, [])
  const area = farm?.farmArea ? `${Number(farm.farmArea)} ${farm.farmAreaUnit.toLowerCase()}` : null

  return <>
    <p className="priceRule">Each plan has one fixed price for its whole term. <b>Farm size does not change it</b>{area && <> — your farm is {area}</>}.</p>
    <div className="plans" role="radiogroup" aria-label="Plan">{plans.map(p => {
      const full = !p.seatsLeft
      const chosen = value === p.code
      return <label key={p.code} className={'plan' + (chosen ? ' chosen' : '') + (full ? ' off' : '')}>
        <input type="radio" name="plan" value={p.code} checked={chosen} disabled={full} onChange={() => onChange(p.code)}
          aria-label={`${p.title}, ${money(p.price)} for ${p.months} months${full ? ', fully booked' : ''}`} aria-describedby={'plan-' + p.code}/>
        <div className="planHead">
          <h3>{p.title}</h3>
          <span className={'tag ' + (full ? 'bad' : 'good')}>{full ? 'Fully booked' : `${p.seatsLeft} of ${SEATS} places open`}</span>
        </div>
        <p className="price"><strong>{money(p.price)}</strong><span>for {p.months} months · about {money(Math.round(p.price / p.months))} a month</span></p>
        <p className="visits"><strong>{p.visitsPerMonth}</strong> farm visit{p.visitsPerMonth > 1 ? 's' : ''} a month<span>{p.frequency}</span></p>
        <div id={'plan-' + p.code}>
          <p className="planLabel">What you get</p>
          <ul>{p.services.map(s => <li key={s}><Check size={15} aria-hidden="true"/>{s}</li>)}</ul>
        </div>
        <p className="fit">{p.limitations}</p>
        <dl className="breakdown">
          <div><dt>Plan price</dt><dd>{money(p.price)}</dd></div>
          <div><dt>Farm size charge{area && ` (${area})`}</dt><dd>{money(0)}</dd></div>
          <div className="total"><dt>You pay</dt><dd>{money(p.price)}</dd></div>
        </dl>
        <span className="choose" aria-hidden="true">{full ? 'No places left' : chosen ? <><Check size={17}/> Selected</> : `Choose ${p.title}`}</span>
      </label>
    })}</div>
  </>
}
