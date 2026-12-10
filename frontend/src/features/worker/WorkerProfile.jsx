import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {useNavigate} from 'react-router-dom'
import {Field, digits} from '../auth/form'
import PlaceFields, {placePayload, placeRules} from '../onboarding/PlaceFields'
import Wizard from '../onboarding/Wizard'
import {Select} from '../onboarding/controls'
import {LANGUAGES} from '../onboarding/options'
import {worker} from '../portal/slices'
import '../onboarding/onboarding.css'
import '../portal/portal.css'

export const SKILLS = ['Land preparation', 'Sowing and planting', 'Weeding', 'Irrigation', 'Spraying', 'Harvesting', 'Tractor operation', 'Livestock care']
export const AVAILABILITY = ['Full-time', 'Part-time', 'Seasonal', 'Not available']

function About({data: {account, profile}, errors}) {
  return <>
    <Field name="name" label="Full name" autoComplete="name" defaultValue={account.name} maxLength={80} error={errors.name}/>
    <Field name="email" label="Email" defaultValue={account.email} readOnly hint="Your sign-in email, from registration"/>
    <div className="two">
      <Field name="phone" label="Phone number" type="tel" autoComplete="tel" defaultValue={account.phone ?? ''} error={errors.phone}/>
      <Select name="preferredLanguage" label="Preferred language" options={LANGUAGES} value={profile?.preferredLanguage ?? 'English'}/>
    </div>
  </>
}

function Work({data: {profile}, errors, clear}) {
  const saved = profile?.skills ?? []
  const own = saved.filter(skill => !SKILLS.includes(skill))
  const [chosen, setChosen] = useState(() => saved.filter(skill => SKILLS.includes(skill)))
  const toggle = skill => event => {
    setChosen(event.target.checked ? [...chosen, skill] : chosen.filter(s => s !== skill))
    clear('skills')
  }
  return <>
    <fieldset className="worktypes" aria-describedby="worktypes-hint">
      <legend>Types of work</legend>
      <p className="hint" id="worktypes-hint">Select all that apply. {chosen.length} selected.</p>
      <div>{SKILLS.map(skill => <label key={skill}>
        <input type="checkbox" name="skills" value={skill} checked={chosen.includes(skill)} onChange={toggle(skill)}/><span>{skill}</span>
      </label>)}</div>
      {errors.skills && <p className="formError" role="alert">{errors.skills}</p>}
    </fieldset>
    <Field name="otherSkills" label="Other work (optional)" defaultValue={own.join(', ')} hint="Separate with commas"/>
    <div className="two">
      <Field name="experienceYears" label="Years of farm work" inputMode="numeric" maxLength={2} defaultValue={profile?.experienceYears ?? ''} error={errors.experienceYears}/>
      <Select name="availability" label="Availability" options={AVAILABILITY} placeholder="Select" value={profile?.availability} error={errors.availability}/>
    </div>
  </>
}

function Place({data: {location}, errors, clear}) {
  return <PlaceFields noun="home" location={location} errors={errors} clear={clear} sharing="Your location and phone number are shared only with farmers you work with or apply to."/>
}

export const skillList = form => {
  const data = new FormData(form)
  const own = String(data.get('otherSkills')).split(',').map(s => s.trim()).filter(Boolean)
  return [...new Set([...data.getAll('skills'), ...own])]
}

const STEPS = [
  {id: 'about', label: 'About you', save: worker.about, Fields: About, refresh: true,
    rules: {
      name: v => v.trim().length >= 2 ? '' : 'Name must be at least 2 characters',
      phone: v => /^[0-9]{10,15}$/.test(digits(v)) ? '' : 'Please enter a valid phone number (10-15 digits)',
      preferredLanguage: () => ''
    },
    payload: v => ({...v, phone: digits(v.phone)})},
  {id: 'work', label: 'Your work', save: worker.work, Fields: Work,
    rules: {
      experienceYears: v => /^\d+$/.test(v.trim()) && Number(v) <= 60 ? '' : 'Enter whole years, from 0 to 60',
      availability: v => v ? '' : 'Choose your availability'
    },
    validate: form => skillList(form).length ? {} : {skills: 'Choose at least one type of work'},
    payload: (v, form) => ({experienceYears: Number(v.experienceYears), availability: v.availability, skills: skillList(form)})},
  {id: 'location', label: 'Location', save: worker.location, Fields: Place, refresh: true, rules: placeRules, payload: placePayload}
]

export default function WorkerProfile({editing}) {
  const dispatch = useDispatch(), navigate = useNavigate()
  const {data, loadError, saving} = useSelector(s => s.worker)
  const [fresh, setFresh] = useState(false)
  const load = () => dispatch(worker.load()).unwrap().then(() => setFresh(true), () => {})
  useEffect(() => { document.title = (editing ? 'Your profile' : 'Set up your profile') + ' · FarmOps'; load() }, [])
  const done = () => {
    if (editing) return 'Your profile is saved.'
    navigate('/worker')
  }
  return <div className="onboarding">
    <h1>{editing ? 'Your profile' : 'Set up your profile'}</h1>
    <p className="about">Each step is saved, so you can stop and come back later.</p>
    {loadError ? <><p className="formError" role="alert">{loadError}</p><button className="outlined" onClick={load}>Try again</button></>
      : fresh && data ? <Wizard steps={STEPS} data={data} saving={saving} noun="home" onDone={done}/> : <p role="status">Loading your profile…</p>}
  </div>
}
