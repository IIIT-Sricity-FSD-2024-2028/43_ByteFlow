// The farmer's crop pages.
import React, {useState} from 'react'
import {Link, NavLink, Route, useNavigate, useParams} from 'react-router-dom'
import {CalendarDays, History, Sprout} from 'lucide-react'
import {Empty} from '../../components/ui'
import {useRecord, useAction} from '../staff/records'
import {Loading, Outcome, Table} from '../staff/ui'
import {Confirm} from '../supervision/shared'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {useFarm} from '../farm/farm'
import {Checks, CropFrame, dates, PlanTag, Section, Timeline, todayIso} from './shared'

const API = '/farmer/crops'
const root = '/farmer/crops'
const AREA_UNITS = ['Acres', 'Hectares', 'Bigha', 'Gunta', 'Cents']
const SOIL_TYPES = ['Alluvial', 'Black', 'Red', 'Laterite', 'Sandy', 'Clay', 'Loamy', 'Peaty']
const WATER = ['Canal', 'Borewell', 'Well', 'Rain-fed', 'Drip Irrigation', 'Pond / Tank', 'Other']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const num = v => v === '' ? undefined : Number(v)

const Tabs = () => <nav className="tabs" aria-label="Crops">
  {[['Crops', ''], ['Plans', '/plans'], ['Timeline', '/timeline'], ['Land and soil', '/land'], ['Calendar', '/calendar'], ['History', '/history']]
    .map(([name, path]) => <NavLink key={name} end to={root + path}>{name}</NavLink>)}
</nav>
const Frame = props => <CropFrame tabs={<Tabs/>} {...props}/>
const planLink = p => <Link to={`${root}/plans/${p.id}`}>{p.cropName}{p.variety && ` · ${p.variety}`}</Link>
const next = p => p.activities.find(a => !a.done)

function usePage(path) {
  const record = useRecord(path)
  return {...record, action: useAction(record.reload)}
}

function Overview() {
  const {data, error, reload} = useRecord(API + '/plans')
  const live = data?.filter(p => !['completed', 'cancelled'].includes(p.status))
  return <Frame title="Crops" about="What is planned and growing on your farm.">
    <div className="actions"><Link className="primary" to={root + '/plans/new'}><Sprout size={17}/>Plan a crop</Link></div>
    <Loading data={data} error={error} retry={reload}/>
    {live && (!live.length ? <Empty icon={Sprout} title="No crops yet" to={root + '/plans/new'} action="Plan your first crop"/>
      : <Table label="Your crops" rows={live} columns={[
        ['Crop', p => <>{planLink(p)}<small>{p.plotName} · {p.area} {p.areaUnit}</small></>],
        ['Season', p => <>{p.season}<small>Sowing {day(p.sowingDate)}</small></>],
        ['Stage', p => <>{p.stage}{p.expectedHarvest && <small>Harvest from {day(p.expectedHarvest)}</small>}</>],
        ['Next activity', p => next(p) ? <>{next(p).title}<small className={next(p).overdue ? 'changed' : ''}>{next(p).overdue ? 'Overdue: ' : ''}{dates(next(p).start, next(p).end)}</small></> : '—'],
        ['Status', p => <PlanTag plan={p}/>]
      ]}/>)}
  </Frame>
}

function Plans() {
  const {data, error, reload} = useRecord(API + '/plans')
  return <Frame title="Crop plans" about="Drafts, plans with your supervisor, and finished plans.">
    <div className="actions"><Link className="primary" to={root + '/plans/new'}>Plan a crop</Link></div>
    <Loading data={data} error={error} retry={reload}/>
    {data && <Table label="Crop plans" empty="No plans yet." rows={data} columns={[
      ['Crop', planLink], ['Plot', p => `${p.plotName} · ${p.area} ${p.areaUnit}`], ['Sowing', p => `${day(p.sowingDate)} · ${p.season}`],
      ['Budget', p => money(p.budget)], ['Status', p => <PlanTag plan={p}/>]
    ]}/>}
  </Frame>
}

function Work() {
  const {data, error, reload} = useRecord(API + '/plans')
  const [only, setOnly] = useState('open')
  const rows = (data ?? []).flatMap(p => p.activities.map(a => ({...a, id: p.id + a.id, plan: p})))
    .filter(a => only === 'all' || (only === 'overdue' ? a.overdue : !a.done))
    .sort((a, b) => (a.start ?? '9999').localeCompare(b.start ?? '9999'))
  return <Frame title="Activity timeline" about="Work from your accepted timelines, across all crops.">
    <div className="formGrid"><label>Show<select value={only} onChange={e => setOnly(e.target.value)}>
      <option value="open">Not completed</option><option value="overdue">Overdue</option><option value="all">Everything</option></select></label></div>
    <Loading data={data} error={error} retry={reload}/>
    {data && (!rows.length ? <Empty icon={CalendarDays} title="No activities to show">Activities appear after you accept a crop timeline.</Empty>
      : <Table label="Activities" rows={rows} columns={[
        ['When', a => <>{dates(a.start, a.end)}{a.overdue && <small className="changed">Overdue</small>}</>],
        ['Activity', a => <><b>{a.title}</b><small>{a.description}</small></>],
        ['Crop', a => planLink(a.plan)],
        ['State', a => a.done ? 'Completed' : 'To do']
      ]}/>)}
  </Frame>
}

function Planner() {
  const {planId} = useParams()
  const catalogue = useRecord(API + '/catalogue')
  const land = useRecord(API + '/land')
  const plan = useRecord(planId ? `${API}/plans/${planId}` : API + '/history')
  const ready = catalogue.data && land.data && plan.data
  return <Frame title={planId ? 'Edit crop plan' : 'Plan a crop'} about="Check the plan, see its timeline, then send it to your supervisor.">
    <Loading data={ready || null} error={catalogue.error || land.error || plan.error} retry={() => { catalogue.reload(); land.reload(); plan.reload() }}/>
    {ready && <PlanForm key={planId ?? 'new'} catalogue={catalogue.data} land={land.data} existing={planId ? plan.data : null}/>}
  </Frame>
}

function PlanForm({catalogue, land, existing}) {
  const navigate = useNavigate()
  const action = useAction()
  const [form, setForm] = useState(() => ({
    plotId: String(existing?.plotId ?? land.plots[0].id), cropId: existing?.refCropId ?? '', sowingDate: existing?.sowingDate ?? todayIso(),
    area: existing?.area ?? '', budget: existing?.budget ?? '', variety: existing?.variety ?? '', season: existing?.season ?? ''
  }))
  const [reasons, setReasons] = useState(existing?.overrides ?? {})
  const [preview, setPreview] = useState(null)
  const [ranked, setRanked] = useState(null)
  const field = name => ({value: form[name], onChange: e => { setForm({...form, [name]: e.target.value}); setPreview(null) }})
  const input = () => ({plotId: Number(form.plotId), cropId: form.cropId, sowingDate: form.sowingDate || undefined, area: num(form.area), budget: num(form.budget), season: form.season || undefined, ...(existing && {planId: existing.id})})

  async function check(e) {
    e.preventDefault()
    const result = await action.run(API + '/assess', 'POST', input(), 'Checked.')
    if (result) setPreview(result)
  }
  async function suggest() {
    const {plotId, sowingDate, area, budget} = input()
    const result = await action.run(API + '/recommendations', 'POST', {plotId, sowingDate, area, budget}, 'Suggestions below.')
    if (result) setRanked(result)
  }
  async function save(submit) {
    const body = {...input(), planId: undefined, variety: form.variety, overrides: reasons, submit}
    const saved = await action.run(existing ? `${API}/plans/${existing.id}` : API + '/plans', existing ? 'PUT' : 'POST', body, submit ? 'Sent to your supervisor.' : 'Draft saved.')
    if (saved) navigate(`${root}/plans/${saved.id}`)
  }
  const seasons = preview?.assessment.seasons
  const choices = seasons ? [...seasons.options.map(o => o.season), ...seasons.unverifiedChoices] : []
  const free = land.allocation.remaining

  return <>
    <form onSubmit={check}>
      <div className="formGrid">
        <label>Plot<select {...field('plotId')}>{land.plots.map(p => <option key={p.id} value={p.id}>{p.name}{p.size ? ` · ${p.size} ${p.areaUnit}` : ''}</option>)}</select></label>
        <label>Crop<select required {...field('cropId')}><option value="">Choose a crop</option>{catalogue.crops.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label>Sowing date<input type="date" required min={todayIso()} {...field('sowingDate')}/></label>
        <label>Area{free !== null && ` (${free} ${land.allocation.unit} free)`}<input type="number" required min="0.01" step="0.01" {...field('area')}/></label>
        <label>Budget (₹)<input type="number" required min="0" step="1" {...field('budget')}/></label>
        <label>Variety (optional)<input maxLength="120" {...field('variety')}/></label>
        {choices.length > 1 && <label>Season<select {...field('season')}><option value="">From the sowing date</option>{choices.map(s => <option key={s}>{s}</option>)}</select></label>}
      </div>
      <Outcome action={action}/>
      <div className="actions">
        <button className="primary" disabled={action.saving}>Check this plan</button>
        <button type="button" className="outlined" disabled={action.saving} onClick={suggest}>Suggest crops for this plot</button>
      </div>
    </form>
    {ranked && <Section title="Suggested crops">
      <p className="hint">For {ranked.plot?.name ?? 'this plot'}, ranked by checks that have data. Crops come from the sowing calendar; checks without data are not counted.</p>
      {ranked.note && <p>{ranked.note}</p>}
      {ranked.recommendations.length > 0 && <Table label="Suggested crops" rows={ranked.recommendations.map(r => ({...r, id: r.crop.id}))} columns={[
        ['Crop', r => <><b>{r.crop.name}</b><small>{r.season} · sow {r.window}{r.duration && ` · ${r.duration}`}</small></>],
        ['Why', r => r.checks.map(c => <div key={c.label} className={'check ' + c.result} style={{whiteSpace: 'normal'}}>{c.result === 'pass' ? '✓' : c.result === 'fail' ? '✕' : '–'} {c.label}: {c.detail}</div>)],
        ['', r => <button type="button" className="outlined" onClick={() => { setForm({...form, cropId: r.crop.id, season: ''}); setPreview(null) }}>Choose {r.crop.name}</button>]
      ]}/>}
    </Section>}
    {preview && <>
      <Section title={`Checks for ${preview.assessment.crop.name}`}>
        <Checks assessment={preview.assessment} reasons={reasons} onReason={(code, value) => setReasons({...reasons, [code]: value})}/>
      </Section>
      {preview.timeline ? <Section title="Proposed timeline"><p className="hint">{preview.timeline.basis}</p><Timeline activities={preview.timeline.activities}/>
        <Outcome action={action}/>
        <div className="actions">
          <button className="primary" disabled={action.saving} onClick={() => save(true)}>Send to supervisor</button>
          <button className="outlined" disabled={action.saving} onClick={() => save(false)}>Save draft</button>
        </div></Section> : <p>Choose a season above and check again to see the timeline.</p>}
    </>}
  </>
}

// The farmer's record of what happened on one activity.
function Record({plan, activity, action}) {
  const row = plan.progress.find(p => p.activityId === activity.id)
  const [cost, setCost] = useState(row?.actualCost ?? '')
  const save = body => action.run(`${API}/plans/${plan.id}/activities/${activity.id}`, 'PATCH', body, 'Recorded.')
  const early = activity.start && activity.start > todayIso()
  return <div className="progressCell">
    <label><input type="checkbox" checked={activity.done} disabled={action.saving || (early && !activity.done)} onChange={e => save({done: e.target.checked})}/>
      {activity.done ? `Done ${day(row?.actualEnd)}` : early ? `From ${day(activity.start)}` : activity.overdue ? <span className="changed">Overdue</span> : 'Mark done'}</label>
    {!early && <input type="number" min="0" aria-label={`Actual cost of ${activity.title}`} placeholder="Cost ₹" value={cost} onChange={e => setCost(e.target.value)}
      onBlur={() => cost !== '' && Number(cost) !== row?.actualCost && save({actualCost: Number(cost)})}/>}
  </div>
}

function Plan() {
  const {planId} = useParams()
  const {data: plan, error, reload, action} = usePage(`${API}/plans/${planId}`)
  return <Frame title={plan ? plan.cropName : 'Crop plan'} about={plan && `${plan.plotName} · ${plan.area} ${plan.areaUnit} · ${plan.season}, sowing ${day(plan.sowingDate)}`}>
    <Loading data={plan} error={error} retry={reload}/>
    {plan && <PlanView plan={plan} action={action}/>}
  </Frame>
}

function PlanView({plan, action}) {
  const navigate = useNavigate()
  const [message, setMessage] = useState('')
  const [picked, setPicked] = useState([])
  const [harvest, setHarvest] = useState({actualSowingDate: plan.progress.find(p => p.activityId === 'sowing')?.actualStart ?? '', harvestDate: todayIso(), actualYield: '', yieldUnit: 'quintal'})
  const accepted = plan.versions.find(v => v.id === plan.acceptedVersionId)
  const current = plan.versions.find(v => v.id === plan.currentVersionId)
  const proposal = accepted && current.id !== accepted.id && plan.status === 'pending_farmer'
  const url = `${API}/plans/${plan.id}`
  const act = async (name, body = {}, done) => { if (await action.run(`${url}/actions/${name}`, 'POST', body, done)) { setMessage(''); setPicked([]) } }
  const reasons = plan.overrides
  const last = [...plan.events].reverse().find(e => e.message)
  const editable = ['draft', 'changes_requested'].includes(plan.status)
  const recording = accepted && ['active', 'pending_farmer', 'revision_requested', 'cancellation_requested'].includes(plan.status)
  const ask = ['pending_farmer', 'active'].includes(plan.status)

  return <>
    <p><PlanTag plan={plan}/> {plan.stage !== 'Planning' && <span>Stage: <b>{plan.stage}</b>{plan.activityCount > 0 && ` · ${plan.doneCount} of ${plan.activityCount} activities done`}</span>}</p>
    {last && plan.status !== 'completed' && <div className="advisory"><b>{last.actorRole === 'Supervisor' ? 'From your supervisor' : 'Your last note'}</b><p>{last.message}</p></div>}
    <Outcome action={action}/>
    {editable && <div className="actions">
      <button className="primary" disabled={action.saving} onClick={() => act('submit', {overrides: reasons}, 'Sent to your supervisor.')}>Send to supervisor</button>
      <Link className="outlined" to={url.replace('/farmer/crops', root) + '/edit'}>Edit plan</Link>
      {plan.status === 'draft' && <Confirm label="Delete draft" title="Delete this draft?" text="It has not been sent to anyone." action={async () => { if (await action.run(url, 'DELETE')) navigate(root + '/plans') }}/>}
    </div>}
    {plan.status === 'pending_supervisor' && <div className="actions"><button className="outlined" onClick={() => act('withdraw', {}, 'Withdrawn. It is a draft again.')}>Withdraw to edit</button></div>}
    {plan.status === 'pending_farmer' && <>
      {proposal ? <p>Your supervisor proposes a revised timeline. Your accepted timeline stays in force unless you accept this one.</p> : <p>Your supervisor has reviewed the timeline below.</p>}
      <div className="actions">
        <button className="primary" disabled={action.saving} onClick={() => act('accept', {}, 'Timeline accepted.')}>Accept timeline</button>
        {proposal && <button className="outlined" disabled={action.saving} onClick={() => act('reject_proposal', {}, 'Kept your current timeline.')}>Keep current timeline</button>}
      </div>
    </>}

    <Section title={proposal ? 'Proposed changes' : 'Timeline'}>
      {current.comment && current.id !== accepted?.id && <p className="hint">Supervisor’s note: {current.comment}</p>}
      <Timeline activities={proposal || !recording ? current.activities : plan.activities} before={proposal ? accepted.activities : undefined}
        control={recording && !proposal ? a => <Record plan={plan} activity={a} action={action}/> : undefined}/>
    </Section>
    {proposal && <Section title="Your current timeline"><Timeline activities={plan.activities} control={a => <Record plan={plan} activity={a} action={action}/>}/></Section>}

    {ask && <Section title={plan.status === 'active' ? 'Ask for a change' : 'Ask your supervisor to change it'}>
      <details><summary>Choose activities (optional)</summary>{current.activities.map(a => <label key={a.id} style={{flexDirection: 'row', fontWeight: 400}}>
        <input type="checkbox" style={{width: 18}} checked={picked.includes(a.id)} onChange={e => setPicked(e.target.checked ? [...picked, a.id] : picked.filter(x => x !== a.id))}/>{a.title}</label>)}</details>
      <label>What should change, or why cancel?<textarea value={message} onChange={e => setMessage(e.target.value)} maxLength="2000"/></label>
      <div className="actions">
        <button className="outlined" disabled={action.saving} onClick={() => act('request_revision', {message, activityIds: picked}, 'Sent to your supervisor.')}>Request changes</button>
        {plan.status === 'active' && <button className="outlined" disabled={action.saving} onClick={() => act('request_cancellation', {message}, 'Cancellation requested.')}>Request cancellation</button>}
      </div>
    </Section>}
    {!accepted && ['draft', 'changes_requested', 'pending_farmer', 'revision_requested'].includes(plan.status) && <Section title="Cancel this plan">
      <label>Reason<input value={message} onChange={e => setMessage(e.target.value)} maxLength="2000"/></label>
      <div className="actions"><button className="outlined" onClick={() => act('cancel', {message}, 'Plan cancelled.')}>Cancel plan</button></div>
    </Section>}

    {plan.status === 'active' && <Section title="Record the harvest">
      <form onSubmit={e => { e.preventDefault(); action.run(url + '/complete', 'POST', {...harvest, actualSowingDate: harvest.actualSowingDate || undefined, actualYield: num(harvest.actualYield)}, 'Harvest recorded.') }}>
        <div className="formGrid">
          {[['Actual sowing date', 'actualSowingDate'], ['Harvest date', 'harvestDate']].map(([label, name]) =>
            <label key={name}>{label}<input type="date" required max={todayIso()} value={harvest[name]} onChange={e => setHarvest({...harvest, [name]: e.target.value})}/></label>)}
          <label>Yield (optional)<input type="number" min="0" step="0.01" value={harvest.actualYield} onChange={e => setHarvest({...harvest, actualYield: e.target.value})}/></label>
          <label>Unit<select value={harvest.yieldUnit} onChange={e => setHarvest({...harvest, yieldUnit: e.target.value})}><option>quintal</option><option>kg</option><option>tonne</option></select></label>
        </div>
        <button className="primary" disabled={action.saving}>Record harvest and finish crop</button>
      </form>
    </Section>}
    {plan.status === 'completed' && <Section title="Harvest"><p>Harvested {day(plan.harvestDate)}{plan.actualYield !== null && ` · ${plan.actualYield} ${plan.yieldUnit}`}</p></Section>}

    <Section title="Checks made on this plan"><Checks assessment={plan.assessment} readOnly given={reasons}/></Section>
    <Section title="History"><ol className="rows">{[...plan.events].reverse().map(e => <li key={e.id}><span className="grow">{e.actorRole}: {e.action.replaceAll('_', ' ')}{e.message && <small>{e.message}</small>}</span><small>{day(e.createdAt)}</small></li>)}</ol></Section>
  </>
}

function Land() {
  const {data, error, reload, action} = usePage(API + '/land')
  const [plot, setPlot] = useState(null)
  const [test, setTest] = useState(null)
  const savePlot = async e => {
    e.preventDefault()
    const body = Object.fromEntries(new FormData(e.target))
    if (await action.run(plot.id ? `${API}/plots/${plot.id}` : API + '/plots', plot.id ? 'PUT' : 'POST', {...body, area: Number(body.area)}, 'Plot saved.')) setPlot(null)
  }
  const saveTest = async e => {
    e.preventDefault()
    const body = Object.fromEntries([...new FormData(e.target)].filter(([, v]) => v !== '').map(([k, v]) => [k, ['testedOn', 'lab'].includes(k) ? v : Number(v)]))
    if (await action.run(`${API}/plots/${test}/soil-tests`, 'POST', body, 'Soil test saved.')) setTest(null)
  }
  return <Frame title="Land and soil" about="Your plots, how much land is in use, and soil test records.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <dl className="facts"><dt>Farm size</dt><dd>{data.farmSize ?? 'Not set'} {data.farmSize && data.allocation.unit}</dd>
        <dt>Planted or planned</dt><dd>{data.allocation.allocated} {data.allocation.unit}</dd>
        <dt>Free</dt><dd>{data.allocation.remaining ?? '—'} {data.allocation.remaining !== null && data.allocation.unit}</dd></dl>
      <Outcome action={action}/>
      {data.plots.map(p => <Section key={p.id} title={p.name} action={<button className="linkish" onClick={() => { setPlot(p); setTest(null) }}>Edit plot</button>}>
        <p>{[p.size && `${p.size} ${p.areaUnit}`, p.soilType && `${p.soilType} soil`, p.irrigation].filter(Boolean).join(' · ') || 'No details recorded.'}</p>
        <Table label={`Soil tests for ${p.name}`} empty="No soil test recorded." rows={p.tests} columns={[
          ['Tested', t => <>{day(t.testedOn)}{t.lab && <small>{t.lab}</small>}</>],
          ['Readings', t => t.ratings.map(r => <div key={r.parameter}>{r.label}: {r.value} {r.unit}{r.rating && <b> · {r.rating}</b>}</div>)],
          ['', t => <Confirm label="Delete" title="Delete this soil test?" text="Plans already checked keep their results." action={() => action.run(`${API}/soil-tests/${t.id}`, 'DELETE', undefined, 'Soil test deleted.')}/>]
        ]}/>
        <div className="actions"><button className="outlined" onClick={() => { setTest(p.id); setPlot(null) }}>Add soil test</button>
          {!p.isDefault && <Confirm label="Delete plot" title={`Delete ${p.name}?`} text="Its soil tests are deleted with it." action={() => action.run(`${API}/plots/${p.id}`, 'DELETE', undefined, 'Plot deleted.')}/>}</div>
        {test === p.id && <form onSubmit={saveTest}><div className="formGrid">
          <label>Test date<input type="date" name="testedOn" required max={todayIso()}/></label><label>Laboratory (optional)<input name="lab" maxLength="120"/></label>
          {[['ph', 'Soil pH'], ['organicCarbon', 'Organic carbon (%)'], ['nitrogen', 'Nitrogen (kg/ha)'], ['phosphorus', 'Phosphorus (kg/ha)'], ['potassium', 'Potassium (kg/ha)']].map(([name, label]) =>
            <label key={name}>{label}<input type="number" step="0.01" min="0" name={name}/></label>)}
        </div><div className="actions"><button className="primary" disabled={action.saving}>Save soil test</button><button type="button" className="outlined" onClick={() => setTest(null)}>Close</button></div></form>}
      </Section>)}
      {data.mainSoil.source === 'location' && <p className="hint">{data.mainSoil.estimate.note} {data.mainSoil.ratings.map(r => `${r.label} ${r.value}`).join(', ')}.</p>}
      <div className="actions"><button className="outlined" onClick={() => { setPlot({areaUnit: data.allocation.unit}); setTest(null) }}>Add plot</button></div>
      {plot && <Section title={plot.id ? `Edit ${plot.name}` : 'New plot'}><form onSubmit={savePlot} key={plot.id ?? 'new'}><div className="formGrid">
        <label>Name<input name="name" required maxLength="80" defaultValue={plot.name}/></label>
        <label>Area<input name="area" type="number" required min="0.01" step="0.01" defaultValue={plot.size}/></label>
        <label>Unit<select name="areaUnit" defaultValue={plot.areaUnit}>{AREA_UNITS.map(u => <option key={u}>{u}</option>)}</select></label>
        <label>Soil type<select name="soilType" defaultValue={plot.soilType ?? ''}><option value="">Not known</option>{SOIL_TYPES.map(u => <option key={u}>{u}</option>)}</select></label>
        <label>Water supply<select name="irrigation" defaultValue={plot.irrigation ?? ''}><option value="">Not known</option>{WATER.map(u => <option key={u}>{u}</option>)}</select></label>
      </div><div className="actions"><button className="primary" disabled={action.saving}>Save plot</button><button type="button" className="outlined" onClick={() => setPlot(null)}>Close</button></div></form></Section>}
    </>}
  </Frame>
}

const sowsIn = (windows, month) => windows.some(w => {
  const [from, to] = [Number(w.start.slice(0, 2)), Number(w.end.slice(0, 2))]
  return from <= to ? month >= from && month <= to : month >= from || month <= to
})

function Calendar() {
  const {data, error, reload} = useRecord(API + '/catalogue')
  const [search, setSearch] = useState('')
  const farm = useFarm()
  const crops = data?.crops.filter(c => c.name.toLowerCase().includes(search.toLowerCase())) ?? []
  return <Frame title="Seasonal calendar and crop catalogue" about={`Sowing windows${farm.place ? ` for ${farm.place}` : ''}, with the reference data behind each crop.`}>
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <div className="formGrid"><label>Find a crop<input type="search" value={search} onChange={e => setSearch(e.target.value)}/></label></div>
      <div className="tableWrap" tabIndex="0" role="region" aria-label="Sowing calendar"><table className="table calendarGrid">
        <thead><tr><th scope="col">Crop</th>{MONTHS.map(m => <th key={m} scope="col">{m}</th>)}</tr></thead>
        <tbody>{crops.map(c => <tr key={c.id}><td>{c.name}</td>{MONTHS.map((m, i) => {
          const open = c.seasons.filter(s => sowsIn(s.windows, i + 1))
          return <td key={m} className={open.length ? 'sow' : ''} title={open.map(s => s.season).join(', ')}>{open.length ? open[0].season.slice(0, 1) : ''}</td>
        })}</tr>)}</tbody>
      </table></div>
      <p className="hint">Shaded months are sowing months. K Kharif, R Rabi, Z Zaid; other letters are the first letter of the season. Dataset {data.version}.</p>
      <Section title="Crop details">{crops.map(c => <details key={c.id}><summary>{c.name}</summary>
        <dl className="facts">
          <dt>Family</dt><dd>{c.family ?? 'No data'}</dd>
          <dt>Duration</dt><dd>{c.durationMin ? `${c.durationMin}–${c.durationMax} days` : 'No data'}</dd>
          <dt>Water need</dt><dd>{c.waterNeedMin ? `${c.waterNeedMin}–${c.waterNeedMax} mm a season` : 'No data'}</dd>
          <dt>Drought sensitivity</dt><dd>{c.droughtSensitivity ?? 'No data'}</dd>
          <dt>Sowing</dt><dd>{c.seasons.map(s => `${s.season}: ${s.windows.map(w => w.label).join(' or ')}`).join(' · ') || 'No calendar'}</dd>
          {c.sources.length > 0 && <><dt>Sources</dt><dd>{[...new Set(c.sources.map(s => s.title))].join('; ')}</dd></>}
        </dl></details>)}</Section>
      <Section title="Soil rating limits and rotation">
        <ul className="notes">{data.soilRanges.map(r => <li key={r.parameter}>{r.parameter}: {r.lowBelow !== null && `low below ${r.lowBelow}`}{r.highAbove !== null && `, high above ${r.highAbove}`} {r.unit} <i>({r.sourceTitle})</i></li>)}
          {data.rotationRules.map(r => <li key={r.reason}>{r.reason} <i>({r.sourceTitle})</i></li>)}</ul>
      </Section>
    </>}
  </Frame>
}

function PastCrops() {
  const {data, error, reload} = useRecord(API + '/history')
  return <Frame title="Crop history" about="Harvested crops, as you recorded them.">
    <Loading data={data} error={error} retry={reload}/>
    {data && (!data.length ? <Empty icon={History} title="No harvests recorded yet">A crop appears here when you record its harvest.</Empty>
      : <Table label="Crop history" rows={data} columns={[
        ['Crop', h => <Link to={`${root}/plans/${h.planId}`}>{h.cropName}{h.variety && ` · ${h.variety}`}</Link>], ['Season', h => h.season],
        ['Sown', h => day(h.sowingDate)], ['Harvested', h => day(h.harvestDate)], ['Area', h => `${h.area} ${h.areaUnit}`],
        ['Cost recorded', h => h.actualCost === null ? '—' : money(h.actualCost)], ['Yield', h => h.actualYield === null ? '—' : `${h.actualYield} ${h.yieldUnit}`]
      ]}/>)}
  </Frame>
}

export const cropRoutes = [
  ['', <Overview/>], ['/plans', <Plans/>], ['/plans/new', <Planner/>], ['/plans/:planId', <Plan/>], ['/plans/:planId/edit', <Planner/>],
  ['/timeline', <Work/>], ['/land', <Land/>], ['/calendar', <Calendar/>], ['/history', <PastCrops/>]
].map(([path, page]) => <Route key={path} path={root + path} element={page}/>)
