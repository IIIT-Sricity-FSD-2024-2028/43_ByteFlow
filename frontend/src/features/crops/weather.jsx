// Weather for the farm and for the farms a supervisor advises, and everyone's notices.
import React, {useState} from 'react'
import {Link, Route, useNavigate, useParams} from 'react-router-dom'
import {Bell, CloudSun} from 'lucide-react'
import {useLive} from '../messaging/live'
import {Empty} from '../../components/ui'
import {useRecord, useAction} from '../staff/records'
import {Loading, Outcome, Table, when} from '../staff/ui'
import {day} from '../supervisor/labels'
import {CropFrame, dates, Section} from './shared'

export const RISK = {high: ['High risk', 'bad'], medium: ['Medium risk', 'wait'], low: ['Low risk', 'wait'], unknown: ['Unknown', ''], clear: ['No hazards found', 'good']}
export const RiskTag = ({risk}) => <span className={'tag ' + RISK[risk][1]}>{RISK[risk][0]}</span>
// WMO weather codes.
export const sky = code => code === 0 ? 'Clear' : code <= 3 ? 'Cloudy' : code <= 48 ? 'Fog' : code <= 57 ? 'Drizzle' : code <= 67 ? 'Rain'
  : code <= 77 ? 'Snow' : code <= 82 ? 'Showers' : code <= 86 ? 'Snow showers' : 'Thunderstorm'
const SOURCES = {forecast: 'forecast', officialAlerts: 'official alerts', cyclones: 'cyclone reports'}
const HAZARDS = ['heavy_rain', 'flood', 'strong_wind', 'thunderstorm', 'cyclone', 'heatwave', 'cold_wave', 'drought', 'other']
const words = text => text.replaceAll('_', ' ').replaceAll('-', ' ')

function Conditions({weather}) {
  const {forecast, hazards, sources, location} = weather
  if (!location) return <p>No farm location is saved, so there is no forecast.</p>
  const missing = Object.entries(sources).filter(([, answered]) => !answered).map(([name]) => SOURCES[name])
  return <>
    {missing.length > 0 && <div className="advisory"><b>Some information is missing</b><p>Not available right now: {missing.join(', ')}. Do not read this page as an all-clear.</p></div>}
    <Section title={`Forecast for ${location.village}, ${location.district}`}>
      {!forecast ? <p>The forecast could not be loaded.</p> : <>
        <div className="now"><strong>{Math.round(forecast.current.temperature)}°C</strong><span>{sky(forecast.current.code)}</span>
          <span>Humidity {forecast.current.humidity}%</span><span>Wind {forecast.current.windKmh} km/h, gusts {forecast.current.windGustKmh}</span></div>
        <div className="forecast" role="region" aria-label="Seven day forecast" tabIndex="0">{forecast.days.map(d => <div key={d.date}>
          <b>{new Date(d.date).toLocaleDateString('en-IN', {weekday: 'short', day: 'numeric'})}</b><span>{sky(d.code)}</span>
          <span>{Math.round(d.maxTemp)}° / {Math.round(d.minTemp)}°</span><span>{d.rainMm ?? '—'} mm · {d.rainChance ?? '—'}%</span><span>Gusts {Math.round(d.windGustKmh)}</span></div>)}</div>
        <p className="hint">Source: Open-Meteo, fetched {when(forecast.fetchedAt)}{forecast.stale && ' (out of date)'}. Forecasts are estimates and grow less certain after three days.</p>
      </>}
    </Section>
    <Section title="Hazards">
      {!hazards.length ? <p>{missing.length ? 'None reported by the sources that answered.' : 'None found by any source.'}</p>
        : <ul className="rows">{hazards.map(h => <li key={h.id}><span className="grow"><b>{h.title}</b><small>{h.description} · {h.source}</small></span><RiskTag risk={h.level}/></li>)}</ul>}
    </Section>
  </>
}

function Advice({crops, empty}) {
  const rows = crops.flatMap(c => c.conflicts.map(x => ({...x, id: c.planId + x.activityId, crop: c.cropName, planId: c.planId})))
  return <Table label="Work the forecast may disrupt" empty={empty} rows={rows} columns={[
    ['Crop', r => r.crop], ['Activity', r => r.title], ['Date', r => <>{day(r.date)}{r.lowerConfidence && <small>Less certain</small>}</>],
    ['Forecast', r => r.problem], ['Suggestion', r => r.advice]
  ]}/>
}

const Limits = ({limits}) => <details><summary>What counts as disruptive</summary>
  <ul className="notes">{Object.entries(limits).map(([type, l]) => <li key={type}>{words(type)}: {[l.rain && `rain of ${l.rain} mm or more a day`, l.gust && `gusts of ${l.gust} km/h or more`, l.heat && `${l.heat}°C or hotter`].filter(Boolean).join(', ')}</li>)}</ul>
  <p className="hint">These are FarmOps working limits for flagging work, not agronomic rules. Your supervisor decides what to change.</p>
</details>

function WarningList({warnings, action, acknowledge}) {
  if (!warnings.length) return <p className="empty">No warnings from your supervisor.</p>
  return <ul className="rows">{warnings.map(w => <li key={w.id}><span className="grow"><b>{w.title}</b>
    <small>{w.message}</small><small>{w.supervisorName} · {when(w.createdAt)} · {w.active ? `valid until ${when(w.validUntil)}` : 'expired'}{w.acknowledgedAt && ' · acknowledged'}</small></span>
    <RiskTag risk={w.severity}/>
    {!w.acknowledgedAt && <button className="outlined" disabled={action.saving} onClick={() => acknowledge(w.id)}>I have seen this</button>}</li>)}</ul>
}

function useFarmWeather() {
  const record = useRecord('/farmer/crops/weather')
  const action = useAction(record.reload)
  return {...record, action, acknowledge: id => action.run(`/farmer/crops/weather/warnings/${id}/acknowledge`, 'POST', undefined, 'Your supervisor will see that you have read it.')}
}

function FarmWeather() {
  const {data, error, reload, action, acknowledge} = useFarmWeather()
  return <CropFrame title="Weather" about="Forecast and hazards for your farm’s coordinates.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <p><RiskTag risk={data.risk}/></p>
      <Outcome action={action}/>
      <Section title="Warnings" action={<Link to="/farmer/weather/warnings">All warnings</Link>}><WarningList warnings={data.warnings.filter(w => w.active)} action={action} acknowledge={acknowledge}/></Section>
      <Conditions weather={data}/>
      <Section title="Your planned work">
        <Advice crops={data.crops} empty="No planned work conflicts with the forecast."/>
        {data.crops.some(c => c.conflicts.length) && <p className="hint">Nothing in your timeline has changed. {data.hasSupervisor ? 'Your supervisor may propose new dates, which you can accept or turn down.' : ''}</p>}
        <Limits limits={data.workLimits}/>
      </Section>
    </>}
  </CropFrame>
}

function Warnings() {
  const {data, error, reload, action, acknowledge} = useFarmWeather()
  return <CropFrame title="Warnings" about="Weather warnings your supervisor has sent you.">
    <p><Link className="link" to="/farmer/weather">Back to weather</Link></p>
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <WarningList warnings={data.warnings} action={action} acknowledge={acknowledge}/>}
  </CropFrame>
}

export const weatherRoutes = [
  ['/farmer/weather', <FarmWeather/>], ['/farmer/weather/warnings', <Warnings/>],
  ['/farmer/weather/warnings/:warningId', <Warnings/>], ['/farmer/weather/warnings/:warningId/take-action', <Warnings/>]
].map(([path, page]) => <Route key={path} path={path} element={page}/>)

export function SupervisorWeather() {
  const {data, error, reload} = useRecord('/supervisor/crops/weather')
  return <CropFrame title="Weather alerts" about="Your farmers’ farms, riskiest first. Farmers hear only what you send them.">
    <Loading data={data} error={error} retry={reload}/>
    {data && (!data.length ? <Empty icon={CloudSun} title="No farmers yet">Weather appears for farmers you supervise.</Empty>
      : <Table label="Farm weather" rows={data.map(r => ({...r, id: r.farmer.id}))} columns={[
        ['Farmer', r => <><Link to={`/supervisor/weather-alerts/${r.farmer.id}`}>{r.farmer.name}</Link>{r.location && <small>{r.location.village}, {r.location.district}</small>}</>],
        ['Risk', r => <RiskTag risk={r.risk}/>],
        ['Now', r => r.current ? `${Math.round(r.current.temperature)}°C, ${sky(r.current.code)}` : '—'],
        ['Hazards', r => r.hazards.length ? r.hazards.map(h => h.title).join(', ') : '—'],
        ['Crops', r => r.crops.join(', ') || '—'],
        ['Work affected', r => r.conflicts]
      ]}/>)}
    <details><summary>How alerts are categorised</summary>
      <Table label="Alert rules" rows={[['Rain in a day', '35.5 mm', '64.5 mm', '115.6 mm'], ['Wind gusts', '40 km/h', '50 km/h', '62 km/h'], ['Maximum temperature', '38°C', '40°C', '45°C'],
        ['Minimum temperature', '7°C or less', '4°C or less', '2°C or less'], ['Cyclone distance', '1000 km', '800 km', '500 km']].map(r => ({id: r[0], r}))}
        columns={['Measure', 'Low', 'Medium', 'High'].map((h, i) => [h, x => x.r[i]])}/>
      <p className="hint">Official alerts keep the issuer’s rating; a thunderstorm is medium, with hail high. An unknown risk means a source did not answer.</p>
    </details>
  </CropFrame>
}

export function SupervisorFarmWeather() {
  const {farmerId} = useParams()
  const {data, error, reload} = useRecord(`/supervisor/crops/weather/${farmerId}`)
  const action = useAction(reload)
  const navigate = useNavigate()
  const [form, setForm] = useState({hazardType: 'heavy_rain', severity: 'medium', title: '', message: '', validHours: 24})
  const field = name => ({value: form[name], onChange: e => setForm({...form, [name]: e.target.value})})
  async function send(e) {
    e.preventDefault()
    if (await action.run(`/supervisor/crops/weather/${farmerId}/warnings`, 'POST', form, 'Warning sent to the farmer.')) setForm({...form, title: '', message: ''})
  }
  return <CropFrame title={data ? data.farmer.name : 'Farm weather'} about={data && `Mobile ${data.farmer.phone}`}>
    <p><Link className="link" to="/supervisor/weather-alerts">All farms</Link></p>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <p><RiskTag risk={data.risk}/></p>
      <Conditions weather={data}/>
      <Section title="Work the forecast may disrupt">
        <Advice crops={data.crops} empty="No planned work conflicts with the forecast."/>
        <div className="actions">{data.crops.filter(c => c.suggested).map(c =>
          <button key={c.planId} className="outlined" onClick={() => navigate(`/supervisor/crop-plans/${c.planId}`, {state: {draft: c.suggested, note: c.conflicts.map(x => `${x.title}: ${x.problem} on ${day(x.date)}`).join('; ')}})}>Draft new dates for {c.cropName}</button>)}</div>
        <Limits limits={data.workLimits}/>
      </Section>
      <Section title="Send a warning">
        <form onSubmit={send}>
          <div className="formGrid">
            <label>Hazard<select {...field('hazardType')}>{HAZARDS.map(h => <option key={h} value={h}>{words(h)}</option>)}</select></label>
            <label>Severity<select {...field('severity')}>{['low', 'medium', 'high'].map(h => <option key={h}>{h}</option>)}</select></label>
            <label>Valid for<select {...field('validHours')}>{[6, 12, 24, 48, 72].map(h => <option key={h} value={h}>{h} hours</option>)}</select></label>
          </div>
          <label>Title<input required maxLength="140" {...field('title')}/></label>
          <label>What should the farmer do?<textarea required maxLength="1000" {...field('message')}/></label>
          <Outcome action={action}/>
          <div className="actions"><button className="primary" disabled={action.saving}>Send warning</button></div>
        </form>
        <ul className="rows">{data.warnings.map(w => <li key={w.id}><span className="grow">{w.title}<small>{dates(w.createdAt)} · {w.acknowledgedAt ? `Farmer saw it ${when(w.acknowledgedAt)}` : 'Not yet acknowledged'}</small></span><RiskTag risk={w.severity}/></li>)}</ul>
      </Section>
    </>}
  </CropFrame>
}

export function Notifications() {
  const {data, error, reload} = useRecord('/notifications')
  const action = useAction(reload)
  useLive(reload)
  return <CropFrame title="Notifications" about="Updates about your farm, work and visits.">
    <Loading data={data} error={error} retry={reload}/>
    {data && (!data.length ? <Empty icon={Bell} title="No notifications">Updates appear here.</Empty> : <>
      {data.some(n => !n.readAt) && <div className="actions"><button className="outlined" disabled={action.saving} onClick={() => action.run('/notifications/read', 'POST', undefined, 'All marked as read.')}>Mark all as read</button></div>}
      <ul className="rows">{data.map(n => <li key={n.id}><span className="grow">{n.link ? <Link className="link" to={n.link}>{n.title}</Link> : <b>{n.title}</b>}<small>{n.body}</small></span>
        {!n.readAt && <span className="tag wait">New</span>}<small>{when(n.createdAt)}</small></li>)}</ul>
    </>)}
  </CropFrame>
}
