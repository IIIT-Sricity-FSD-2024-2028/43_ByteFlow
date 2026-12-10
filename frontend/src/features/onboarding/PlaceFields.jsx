import React from 'react'
import {Field} from '../auth/form'
import LocationStep from './LocationStep'
import {STATES} from './options'
import {Select} from './controls'

const within = (min, max) => v => v.trim() !== '' && Number(v) >= min && Number(v) <= max
const required = label => v => v.trim() ? '' : label + ' is required'

export const placeRules = {
  latitude: v => within(6, 38)(v) ? '' : 'Enter a latitude inside India (6 to 38)',
  longitude: v => within(68, 98)(v) ? '' : 'Enter a longitude inside India (68 to 98)',
  source: () => '', addressLine: () => '',
  villageTown: required('Village or town'), district: required('District'), state: required('State'),
  pinCode: v => /^[1-9][0-9]{5}$/.test(v.trim()) ? '' : 'PIN code must be 6 digits and cannot start with 0'
}
export const placePayload = v => ({...v, latitude: Number(v.latitude), longitude: Number(v.longitude), pinCode: v.pinCode.trim()})

export default function PlaceFields({location, errors, clear, noun = 'farm', sharing}) {
  return <>
    <div className="two">
      <Field name="villageTown" label="Village or town" defaultValue={location?.villageTown ?? ''} maxLength={120} error={errors.villageTown}/>
      <Field name="district" label="District" defaultValue={location?.district ?? ''} maxLength={120} error={errors.district}/>
    </div>
    <div className="two">
      <Select name="state" label="State" options={STATES} placeholder="Select state" value={location?.state} error={errors.state}/>
      <Field name="pinCode" label="PIN code" inputMode="numeric" onInput={e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 6) }} defaultValue={location?.pinCode ?? ''} error={errors.pinCode}/>
    </div>
    <Field name="addressLine" label="Street or landmark (optional)" defaultValue={location?.addressLine ?? ''} maxLength={300}/>
    <LocationStep noun={noun} saved={location} errors={errors} onFill={() => clear('latitude', 'longitude')}/>
    <p className="hint">{sharing}</p>
  </>
}
