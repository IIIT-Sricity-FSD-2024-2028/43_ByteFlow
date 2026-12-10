import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {useNavigate} from 'react-router-dom'
import {Field, digits} from '../auth/form'
import PlaceFields, {placePayload, placeRules} from './PlaceFields'
import Wizard from './Wizard'
import {Select} from './controls'
import {loadOnboarding, saveAbout, saveFarm, saveLocation} from './onboardingSlice'
import {AREA_UNITS, IRRIGATION_SOURCES, LANGUAGES, OWNERSHIP, SOIL_TYPES} from './options'
import './onboarding.css'

const rules = {
  about: {
    name: v => v.trim().length >= 2 ? '' : 'Name must be at least 2 characters',
    phone: v => /^[0-9]{10,15}$/.test(digits(v)) ? '' : 'Please enter a valid phone number (10-15 digits)',
    preferredLanguage: () => '',
    farmingExperience: v => v.trim() === '' || /^\d+$/.test(v.trim()) && Number(v) <= 80 ? '' : 'Enter whole years, from 0 to 80'
  },
  farm: {
    farmName: () => '',
    farmArea: v => /^\d+(\.\d{1,2})?$/.test(v.trim()) && Number(v) >= 0.01 && Number(v) <= 100000 ? '' : 'Enter an area greater than 0, with up to 2 decimals',
    farmAreaUnit: () => '', ownership: () => '', soilType: () => '', irrigationSource: () => '',
    farmingMethod: () => '', pastCrops: () => '', farmingSpend: () => '', landProblem: () => ''
  },
  location: placeRules
}
const payload = {
  about: v => ({...v, phone: digits(v.phone), farmingExperience: v.farmingExperience.trim() === '' ? null : Number(v.farmingExperience)}),
  farm: v => ({...v, farmArea: Number(v.farmArea)}),
  location: placePayload
}
function AboutFields({data: {account, profile}, errors}) {
  return <>
    <Field name="name" label="Full name" autoComplete="name" defaultValue={account.name} maxLength={80} error={errors.name}/>
    <Field name="email" label="Email" defaultValue={account.email} readOnly hint="Your sign-in email, from registration"/>
    <div className="two">
      <Field name="phone" label="Phone number" type="tel" autoComplete="tel" defaultValue={account.phone ?? ''} error={errors.phone}/>
      <Select name="preferredLanguage" label="Preferred language" options={LANGUAGES} value={profile?.preferredLanguage ?? 'English'} error={errors.preferredLanguage}/>
    </div>
    <Field name="farmingExperience" label="Years of farming experience (optional)" inputMode="numeric" defaultValue={profile?.farmingExperience ?? ''} maxLength={2} error={errors.farmingExperience}/>
  </>
}

function FarmFields({data: {profile}, errors}) {
  const extras = ['farmingMethod', 'pastCrops', 'farmingSpend', 'landProblem']
  return <>
    <div className="two">
      <Field name="farmArea" label="Total farm area" inputMode="decimal" defaultValue={profile?.farmArea ?? ''} error={errors.farmArea} hint="Crops you plan later must fit within it"/>
      <Select name="farmAreaUnit" label="Area unit" options={AREA_UNITS} value={profile?.farmAreaUnit ?? 'Acres'} error={errors.farmAreaUnit}/>
    </div>
    <Field name="farmName" label="Farm name (optional)" defaultValue={profile?.farmName ?? ''} maxLength={100} error={errors.farmName}/>
    <div className="two">
      <Select name="ownership" label="Land ownership (optional)" options={OWNERSHIP} placeholder="Not set" value={profile?.ownership}/>
      <Select name="soilType" label="Soil type (optional)" options={SOIL_TYPES} placeholder="Not sure" value={profile?.soilType}/>
    </div>
    <Select name="irrigationSource" label="Water supply (optional)" options={IRRIGATION_SOURCES} placeholder="Not sure" value={profile?.irrigationSource}/>
    <details className="more-details" open={extras.some(key => profile?.[key])}>
      <summary>More about your land (optional)</summary>
      <Field name="pastCrops" label="Crops grown before" defaultValue={profile?.pastCrops ?? ''} maxLength={200}/>
      <div className="two">
        <Field name="farmingMethod" label="Farming method" placeholder="For example organic or mixed" defaultValue={profile?.farmingMethod ?? ''} maxLength={60}/>
        <Field name="farmingSpend" label="Spending on farming" defaultValue={profile?.farmingSpend ?? ''} maxLength={100}/>
      </div>
      <Field name="landProblem" label="Problems with the land" placeholder="For example waterlogging, salinity or erosion" defaultValue={profile?.landProblem ?? ''} maxLength={500}/>
    </details>
  </>
}

function LocationFields({data: {location}, errors, clear}) {
  return <PlaceFields location={location} errors={errors} clear={clear} sharing="Your farm location and phone number are shared with the supervisor you request."/>
}
const STEPS = [
  {id: 'about', label: 'About you', rules: rules.about, payload: payload.about, save: saveAbout, Fields: AboutFields, refresh: true},
  {id: 'farm', label: 'Your farm', rules: rules.farm, payload: payload.farm, save: saveFarm, Fields: FarmFields},
  {id: 'location', label: 'Location', rules: rules.location, payload: payload.location, save: saveLocation, Fields: LocationFields, refresh: true}
]

export default function Onboarding() {
  const dispatch = useDispatch(), navigate = useNavigate()
  const {data, loadError, saving} = useSelector(s => s.onboarding)
  const [fresh, setFresh] = useState(false)
  const load = () => dispatch(loadOnboarding()).unwrap().then(() => setFresh(true), () => {})
  useEffect(() => { document.title = 'Set up your farm · FarmOps'; load() }, [])
  const done = result => {
    if (result.stage === 'unlocked') return 'Your farm profile is saved.'
    navigate('/farmer/supervision/find', {state: {saved: true}})
  }
  return <div className="onboarding">
    <h1>Set up your farm</h1>
    <p className="about">Three short steps. Each one is saved, so you can stop and come back later.</p>
    {loadError ? <><p className="formError" role="alert">{loadError}</p><button className="outlined" onClick={load}>Try again</button></>
      : fresh && data ? <Wizard steps={STEPS} data={data} saving={saving} noun="farm" onDone={done}/> : <p role="status">Loading your profile…</p>}
  </div>
}
