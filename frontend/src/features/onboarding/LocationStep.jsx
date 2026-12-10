import React, {useState} from 'react'
import {LocateFixed, Search} from 'lucide-react'
import {Field} from '../auth/form'
import {farmerApi} from '../../services/farmerApi'
import MapPicker from './MapPicker'
import {LOCATION_ERRORS, currentPosition, parsePair} from './geolocation'
import {toPoint} from './location'

const WHY = {
  farm: 'Use the position of your farm, even if you are somewhere else now. Nearby supervisors are matched to it.',
  home: 'Use the place you usually travel to work from. Nearby farm work is matched to it.',
  workplace: 'Use the farm or service centre you work from. Farmers within 15 km of it can find you once you are verified.'
}
const seven = value => String(Number(value.toFixed(7)))

// Search the map for a village or landmark; choosing a result moves the pin.
function PlaceSearch({onChoose}) {
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [results, setResults] = useState(null)
  const [error, setError] = useState('')

  async function search() {
    if (query.trim().length < 3) return setError('Type at least 3 characters.')
    setBusy(true)
    setError('')
    try { setResults(await farmerApi.searchPlaces(query.trim())) }
    catch { setResults(null); setError('Search is unavailable right now. Move the pin on the map or enter coordinates instead.') }
    finally { setBusy(false) }
  }

  return <div className="field">
    <label htmlFor="place">Search for a village, town or landmark</label>
    <div className="place-search">
      <input id="place" type="search" value={query} maxLength={120} onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); search() } }}/>
      <button type="button" className="outlined" onClick={search} disabled={busy}><Search size={18}/>{busy ? 'Searching…' : 'Search'}</button>
    </div>
    {error && <small className="formError" role="alert">{error}</small>}
    {results && (results.length
      ? <ul className="places">{results.map(place => <li key={place.latitude + ',' + place.longitude}>
          <button type="button" onClick={() => { setResults(null); onChoose(place) }}>{place.label}</button>
        </li>)}</ul>
      : <small role="status">No places found. Try a nearby town, or move the pin on the map.</small>)}
  </div>
}

// The farm's position: searched, from the device, pinned on the map, or typed.
export default function LocationStep({saved, errors, onFill, noun = 'farm'}) {
  const [point, setPoint] = useState({latitude: saved?.latitude ?? '', longitude: saved?.longitude ?? '', source: saved?.source ?? 'MANUAL'})
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState({})

  function fill(latitude, longitude, source, found) {
    setPoint({latitude, longitude, source})
    setNote(found ? {found} : {})
    onFill()
  }
  async function locate() {
    setLocating(true)
    setNote({})
    const {position, error} = await currentPosition()
    setLocating(false)
    if (error) return setNote({error: LOCATION_ERRORS[error]})
    fill(seven(position.latitude), seven(position.longitude), 'GPS', `Location found, accurate to about ${Math.round(position.accuracy)} m. Check that the pin is on your ${noun}.`)
  }
  const pin = (latitude, longitude) => fill(seven(latitude), seven(longitude), 'MAP')
  const type = key => event => setPoint({...point, [key]: event.target.value, source: 'MANUAL'})
  function paste(event) {
    const pair = parsePair(event.clipboardData.getData('text'))
    if (!pair) return
    event.preventDefault()
    fill(pair[0], pair[1], 'MANUAL')
  }

  return <fieldset className="position">
    <legend>{noun[0].toUpperCase() + noun.slice(1)} position</legend>
    <p className="hint">{WHY[noun]}</p>
    <PlaceSearch onChoose={place => pin(place.latitude, place.longitude)}/>
    <button type="button" className="outlined" onClick={locate} disabled={locating} aria-busy={locating}>
      <LocateFixed size={18}/>{locating ? 'Finding your location…' : 'Use my current location'}
    </button>
    {note.error && <p className="formError" role="alert">{note.error}</p>}
    {note.found && <p className="notice" role="status">{note.found}</p>}
    <MapPicker point={toPoint(point.latitude, point.longitude)} onPick={pin}/>
    <p className="hint">Tap the map to place the pin, or drag it onto your {noun}.</p>
    <div className="two">
      <Field name="latitude" label="Latitude" inputMode="decimal" value={point.latitude} onChange={type('latitude')} onPaste={paste} error={errors.latitude}/>
      <Field name="longitude" label="Longitude" inputMode="decimal" value={point.longitude} onChange={type('longitude')} onPaste={paste} error={errors.longitude}/>
    </div>
    <p className="hint">Search terms and pin positions are sent to OpenStreetMap to find places and check the address.</p>
    <input type="hidden" name="source" value={point.source}/>
  </fieldset>
}
