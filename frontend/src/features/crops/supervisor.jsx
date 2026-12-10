// Plans a supervisor reviews, and the timelines they send back.
import React, {useState} from 'react'
import {Link, useLocation, useParams} from 'react-router-dom'
import {Sprout} from 'lucide-react'
import {Empty} from '../../components/ui'
import {useRecord, useAction} from '../staff/records'
import {Loading, Outcome, Table} from '../staff/ui'
import {Confirm} from '../supervision/shared'
import {day} from '../supervisor/labels'
import {money} from '../../utils/format'
import {Checks, CropFrame, PlanTag, Section, Timeline, todayIso} from './shared'

const API = '/supervisor/crops'
const WAITING = ['pending_supervisor', 'revision_requested', 'cancellation_requested']

export function SupervisorPlans() {
  const {data, error, reload} = useRecord(API + '/plans')
  const [only, setOnly] = useState('all')
  const rows = (data ?? []).filter(p => only === 'all' || (only === 'waiting' ? WAITING.includes(p.status) : only === 'overdue' ? p.overdueCount : p.status === only))
  return <CropFrame title="Crop plans" about="Plans from the farmers you supervise.">
    <div className="formGrid"><label>Show<select value={only} onChange={e => setOnly(e.target.value)}>
      <option value="all">All plans</option><option value="waiting">Waiting for you</option><option value="overdue">With overdue work</option>
      <option value="active">Active</option><option value="completed">Completed</option></select></label></div>
    <Loading data={data} error={error} retry={reload}/>
    {data && (!data.length ? <Empty icon={Sprout} title="No plans yet">Plans appear when your farmers send them.</Empty>
      : <Table label="Crop plans" empty="No plans match." rows={rows} columns={[
        ['Farmer', p => p.farmerName],
        ['Crop', p => <><Link to={`/supervisor/crop-plans/${p.id}`}>{p.cropName}</Link><small>{p.plotName} · {p.area} {p.areaUnit}</small></>],
        ['Sowing', p => <>{day(p.sowingDate)}<small>{p.season}</small></>],
        ['Progress', p => <>{p.stage}{p.overdueCount > 0 && <small className="changed">{p.overdueCount} overdue</small>}</>],
        ['Status', p => <PlanTag plan={p}/>]
      ]}/>)}
  </CropFrame>
}

const FIELDS = ({id, type, title, description, start, end, resources, estimatedCost, actions, basis}) => ({id, type, title, description, start, end, resources, estimatedCost, actions, basis})

function Editor({rows, setRows, done}) {
  const set = (i, changes) => setRows(rows.map((r, n) => n === i ? {...r, ...changes} : r))
  return <>
    <Table label="Edit timeline" rows={rows.map((r, i) => ({...r, i}))} columns={[
      ['Activity', r => <><input aria-label={`Title of activity ${r.i + 1}`} value={r.title} disabled={done.has(r.id)} onChange={e => set(r.i, {title: e.target.value})}/>
        <input aria-label={`Notes for ${r.title}`} value={r.description ?? ''} disabled={done.has(r.id)} placeholder="Notes" onChange={e => set(r.i, {description: e.target.value})}/>
        {done.has(r.id) && <small>Completed by the farmer; it cannot change.</small>}</>],
      ['Start', r => <input type="date" aria-label={`Start of ${r.title}`} value={r.start ?? ''} disabled={done.has(r.id)} onChange={e => set(r.i, {start: e.target.value || null})}/>],
      ['End', r => <input type="date" aria-label={`End of ${r.title}`} value={r.end ?? ''} disabled={done.has(r.id)} onChange={e => set(r.i, {end: e.target.value || null})}/>],
      ['', r => !done.has(r.id) && <button type="button" className="outlined" aria-label={`Remove ${r.title}`} onClick={() => setRows(rows.filter((_, n) => n !== r.i))}>Remove</button>]
    ]}/>
    <div className="actions"><button type="button" className="outlined" onClick={() => setRows([...rows,
      {id: 'added-' + Date.now(), type: 'custom', title: 'New activity', description: '', start: null, end: null, resources: [], estimatedCost: null, actions: [], basis: 'Added by supervisor'}])}>Add activity</button></div>
  </>
}

export function SupervisorPlan() {
  const {planId} = useParams()
  const {data: plan, error, reload} = useRecord(`${API}/plans/${planId}`)
  return <CropFrame title={plan ? `${plan.cropName} · ${plan.farmerName}` : 'Crop plan'} about={plan && `${plan.plotName} · ${plan.area} ${plan.areaUnit} · ${plan.season}, sowing ${day(plan.sowingDate)} · budget ${money(plan.budget)}`}>
    <p><Link className="link" to="/supervisor/crop-plans">All plans</Link></p>
    <Loading data={plan} error={error} retry={reload}/>
    {plan && <Review plan={plan} reload={reload}/>}
  </CropFrame>
}

function Review({plan, reload}) {
  const action = useAction(reload)
  const {state} = useLocation()
  const farmer = useRecord(`${API}/farmers/${plan.farmerId}`)
  const accepted = plan.versions.find(v => v.id === plan.acceptedVersionId)
  const current = plan.versions.find(v => v.id === plan.currentVersionId)
  const done = new Set(plan.progress.filter(p => p.actualEnd).map(p => p.activityId))
  const canRevise = ['pending_supervisor', 'revision_requested', 'active'].includes(plan.status)
  const [rows, setRows] = useState(() => state?.draft && canRevise ? state.draft.map(FIELDS) : null)
  const [message, setMessage] = useState(() => state?.draft ? `Weather: ${state.note}` : '')
  const note = [...plan.events].reverse().find(e => e.message && e.actorRole === 'Farmer')
  const act = async (name, extra = {}, text) => {
    if (await action.run(`${API}/plans/${plan.id}/actions/${name}`, 'POST', {message: message || undefined, ...extra}, text)) { setRows(null); setMessage('') }
  }
  const send = name => act(name, rows ? {activities: rows.map(FIELDS)} : {}, name === 'propose' ? 'Revision sent. The farmer’s timeline is unchanged until they accept.' : 'Sent to the farmer.')
  const open = !['completed', 'cancelled', 'draft'].includes(plan.status)

  return <>
    <p><PlanTag plan={plan}/> {plan.stage !== 'Planning' && <span>Stage: <b>{plan.stage}</b> · {plan.doneCount} of {plan.activityCount} done{plan.overdueCount > 0 && <span className="changed"> · {plan.overdueCount} overdue</span>}</span>}</p>
    {note && <div className="advisory"><b>From the farmer</b><p>{note.message}</p>
      {note.activityIds?.length > 0 && <p>About: {current.activities.filter(a => note.activityIds.includes(a.id)).map(a => a.title).join(', ')}</p>}</div>}
    <Section title="Checks"><Checks assessment={plan.assessment} readOnly given={plan.overrides}/></Section>

    <Section title={rows ? 'Revised timeline' : plan.status === 'pending_farmer' ? 'Sent to the farmer' : 'Timeline'}
      action={canRevise && <button className="linkish" onClick={() => setRows(rows ? null : (accepted ? plan.activities : current.activities).map(FIELDS))}>{rows ? 'Discard edits' : 'Edit timeline'}</button>}>
      {rows && <p className="hint">Each activity must start after the one before it ends. Nothing changes for the farmer until they accept.</p>}
      {rows ? <Editor rows={rows} setRows={setRows} done={done}/>
        : <Timeline activities={plan.status === 'pending_farmer' ? current.activities : accepted ? plan.activities : current.activities}
          before={plan.status === 'pending_farmer' && accepted ? accepted.activities : undefined}
          control={accepted && plan.status === 'active' ? a => a.done ? `Done ${day(a.actualEnd)}` : a.overdue ? <span className="changed">Overdue</span> : a.start > todayIso() ? 'Upcoming' : 'Due' : undefined}/>}
    </Section>

    {open && plan.status !== 'changes_requested' && <Section title="Respond">
      <label>Note to the farmer<textarea value={message} onChange={e => setMessage(e.target.value)} maxLength="2000"/></label>
      <Outcome action={action}/>
      <div className="actions">
        {plan.status === 'pending_supervisor' && <>
          <button className="primary" disabled={action.saving} onClick={() => send('approve')}>{rows ? 'Send edited timeline' : 'Approve timeline'}</button>
          <button className="outlined" disabled={action.saving} onClick={() => act('request_changes', {}, 'Returned to the farmer.')}>Request corrections</button></>}
        {plan.status === 'revision_requested' && <>
          {(rows || !accepted) && <button className="primary" disabled={action.saving} onClick={() => send('approve')}>Send revised timeline</button>}
          {accepted ? <button className="outlined" disabled={action.saving} onClick={() => act('decline_modification', {}, 'Kept the current timeline.')}>Decline the change</button>
            : <button className="outlined" disabled={action.saving} onClick={() => act('request_changes', {}, 'Returned to the farmer.')}>Request corrections</button>}</>}
        {plan.status === 'active' && rows && <button className="primary" disabled={action.saving} onClick={() => send('propose')}>Propose revision</button>}
        {plan.status === 'cancellation_requested' && <>
          <button className="primary" disabled={action.saving} onClick={() => act('approve_cancellation', {}, 'Crop cancelled.')}>Approve cancellation</button>
          <button className="outlined" disabled={action.saving} onClick={() => act('decline_cancellation', {}, 'The crop stays active.')}>Decline cancellation</button></>}
        {plan.status !== 'cancellation_requested' && <Confirm label="Cancel plan" title="Cancel this crop plan?" text="The farmer is told, with your note as the reason. This cannot be undone." disabled={action.saving} action={() => act('cancel', {}, 'Plan cancelled.')}/>}
      </div>
    </Section>}

    <Section title="Farm and crop history">
      <Loading data={farmer.data} error={farmer.error} retry={farmer.reload}/>
      {farmer.data && <>
        <dl className="facts"><dt>Farm</dt><dd>{farmer.data.farmer.farmName ?? '—'} · {farmer.data.farmer.location ?? 'No location'}</dd><dt>Mobile</dt><dd>{farmer.data.farmer.phone}</dd>
          {farmer.data.plots.map(p => <React.Fragment key={p.id}><dt>{p.name}</dt><dd>{[p.size && `${p.size} ${p.areaUnit}`, p.soilType, p.irrigation,
            p.tests[0] ? `tested ${day(p.tests[0].testedOn)}: ${p.tests[0].ratings.map(r => `${r.label} ${r.value}`).join(', ')}` : 'no soil test'].filter(Boolean).join(' · ')}</dd></React.Fragment>)}</dl>
        <Table label="Past crops" empty="No harvests recorded." rows={farmer.data.history} columns={[
          ['Crop', h => h.cropName], ['Season', h => h.season], ['Harvested', h => day(h.harvestDate)], ['Area', h => `${h.area} ${h.areaUnit}`], ['Yield', h => h.actualYield === null ? '—' : `${h.actualYield} ${h.yieldUnit}`]]}/>
      </>}
    </Section>
    <Section title="History"><ol className="rows">{[...plan.events].reverse().map(e => <li key={e.id}><span className="grow">{e.actorRole}: {e.action.replaceAll('_', ' ')}{e.message && <small>{e.message}</small>}</span><small>{day(e.createdAt)}</small></li>)}</ol></Section>
  </>
}
