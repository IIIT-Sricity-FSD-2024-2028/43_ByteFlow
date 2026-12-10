import React, {useEffect, useRef, useState} from 'react'
import {farmerApi} from '../../services/farmerApi'
import MapPicker from './MapPicker'
import {addressWarnings} from './location'

const SOURCES = {GPS: 'Device location', MAP: 'Picked on the map', MANUAL: 'Entered by hand'}

// The farmer checks the pin and address before anything is saved.
export default function LocationReview({location, saving, error, onChange, onConfirm, noun = 'farm'}) {
  const {latitude, longitude, source, addressLine, villageTown, district, state, pinCode} = location
  const [check, setCheck] = useState(null)
  const heading = useRef(null)
  useEffect(() => {
    heading.current.focus()
    let gone = false
    farmerApi.reversePlace({latitude, longitude}).then(
      found => !gone && setCheck({warnings: addressWarnings(location, found)}),
      () => !gone && setCheck({unavailable: true}))
    return () => { gone = true }
  }, [])

  return <section className="panel setupForm">
    <h2 ref={heading} tabIndex={-1}>Confirm your {noun} location</h2>
    <MapPicker point={[latitude, longitude]}/>
    <dl className="review">
      <dt>Address</dt><dd>{[addressLine, villageTown, district, state].filter(Boolean).join(', ')} {pinCode}</dd>
      <dt>Position</dt><dd>{latitude}, {longitude} ({SOURCES[source]})</dd>
    </dl>
    <div role="status">
      {!check && <p className="hint">Checking the pin against your address…</p>}
      {check?.unavailable && <p className="hint">The address could not be checked just now. Please look at the map yourself.</p>}
      {check?.warnings?.length > 0 && <div className="warning">
        {check.warnings.map(text => <p key={text}>{text}</p>)}
        <p>Map data can be wrong. If the pin is on your {noun}, you can still save.</p>
      </div>}
    </div>
    {error && <p className="formError banner" role="alert">{error}</p>}
    <div className="setupActions">
      <button type="button" className="outlined" onClick={onChange} disabled={saving}>Change</button>
      <button type="button" className="primary" onClick={onConfirm} disabled={saving}>{saving ? 'Saving…' : 'Confirm and save'}</button>
    </div>
  </section>
}
