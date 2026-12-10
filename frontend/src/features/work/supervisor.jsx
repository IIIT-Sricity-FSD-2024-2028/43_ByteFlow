// The supervisor's farmers, schedule, visit requests and reports.
import React, {useState} from 'react'
import {Link, Route} from 'react-router-dom'
import {CalendarDays, UsersRound} from 'lucide-react'
import {Empty} from '../../components/ui'
import {Issues} from './issues'
import {Report} from './farmer-work'
import {Form, Frame, Loading, Outcome, PhotoInput, Section, Table, Tag, day, options, todayIso, useAction, useRecord} from './shared'

function Farmers() {
  const {data, error, reload} = useRecord('/supervisor/farmers')
  return <Frame title="Farmers" about="Farmers with a paid supervision plan with you.">
    <Loading data={data} error={error} retry={reload}/>
    {data && (data.length ? <Section title="Your farmers"><Table label="Farmers" rows={data} columns={[
      ['Farmer', f => <><b>{f.name}</b><small>{f.phone}</small></>], ['Farm', f => <>{f.farmName}<small>{f.villageTown}, {f.district}</small></>],
      ['Area', f => `${f.area ?? '—'} ${f.unit ?? ''}`], ['Crop plans', f => <Link to="/supervisor/crop-plans">{f.plans}</Link>], ['Workers', f => f.workers],
      ['Open issues', f => <Link to="/supervisor/issues">{f.issues}</Link>], ['', f => <Link to={'/supervisor/weather-alerts/' + f.id}>Weather</Link>]
    ]}/></Section> : <Empty icon={UsersRound} title="No farmers yet">Accepted and paid requests appear here.</Empty>)}
  </Frame>
}

function Schedule() {
  const {data, error, reload} = useRecord('/supervisor/visits')
  const due = (data?.requests ?? []).filter(r => r.status === 'accepted').sort((a, b) => a.scheduledDate.localeCompare(b.scheduledDate))
  const followUps = (data?.reports ?? []).filter(r => r.followUpDate && r.followUpDate >= todayIso())
  return <Frame title="Schedule" about="Accepted visits and follow-ups.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Visits to make">{due.length ? <Table label="Visits" rows={due} columns={[
        ['Date', r => <>{day(r.scheduledDate)}{r.scheduledDate < todayIso() && <small className="changed">Overdue</small>}</>], ['Farmer', r => r.farmerName], ['Task', r => r.task ? <>{r.task.title}<small>{r.type}</small></> : r.type], ['Notes', r => r.message ?? '—'],
        ['', () => <Link to="/supervisor/inspections">Write report</Link>]
      ]}/> : <Empty icon={CalendarDays} title="Nothing scheduled">Accepted visit requests appear here.</Empty>}</Section>
      {followUps.length > 0 && <Section title="Follow-ups"><Table label="Follow-ups" rows={followUps} columns={[['Date', r => day(r.followUpDate)], ['Farmer', r => r.farmerName], ['Priority', r => r.priority ?? '—']]}/></Section>}
    </>}
  </Frame>
}

function Inspections() {
  const {data, error, reload} = useRecord('/supervisor/visits')
  const action = useAction(reload)
  const [dates, setDates] = useState({})
  const [editing, setEditing] = useState(null)
  const pending = (data?.requests ?? []).filter(r => r.status === 'pending')
  const accepted = (data?.requests ?? []).filter(r => r.status === 'accepted' && !data.reports.some(p => p.requestId === r.id))
  const answer = (r, decision) => action.run(`/supervisor/visits/${r.id}/answer`, 'POST', {decision, ...(decision === 'accept' && dates[r.id] && {scheduledDate: dates[r.id]})}, decision === 'accept' ? 'Visit accepted.' : 'Visit declined.')
  async function save({subject, ...body}, submit) {
    const [kind, id] = (subject ?? '').split('-')
    const target = editing ? {} : kind === 'visit' ? {requestId: Number(id)} : {farmerId: Number(id)}
    const compliance = body.compliance?.split(',').map(s => s.trim()).filter(Boolean)
    const result = await action.run('/supervisor/reports' + (editing ? '/' + editing.id : ''), editing ? 'PUT' : 'POST', {...body, compliance, ...target, submit}, submit ? 'Report sent to the farmer.' : 'Draft saved. Add photos, then send it.')
    if (result !== undefined) setEditing(submit ? null : result.reports.find(r => r.id === result.savedId))
    return result
  }
  const subjects = [...accepted.map(r => [`visit-${r.id}`, `Visit: ${r.farmerName}, ${day(r.scheduledDate)}`]), ...(data?.farmers ?? []).map(f => [`farm-${f.id}`, `Without a request: ${f.name}`])]
  const drafts = (data?.reports ?? []).filter(r => r.status === 'draft')
  return <Frame title="Inspections" about="Answer visit requests and record what you found.">
    <Outcome action={action}/><Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Visit requests"><Table label="Visit requests" rows={pending} empty="No requests waiting." columns={[
        ['Farmer', r => <b>{r.farmerName}</b>], ['Asked for', r => <>{day(r.preferredDate)}<small>{r.type}{r.message && ` · ${r.message}`}</small></>],
        ['', r => <div className="rowActions"><label>Your date<input type="date" min={todayIso()} value={dates[r.id] ?? ''} onChange={e => setDates({...dates, [r.id]: e.target.value})}/></label>
          <button className="outlined" disabled={action.saving} onClick={() => answer(r, 'accept')}>Accept</button>
          <button className="outlined" disabled={action.saving} onClick={() => answer(r, 'reject')}>Decline</button></div>]
      ]}/></Section>
      {drafts.length > 0 && <Section title="Drafts"><ul className="rows">{drafts.map(r => <li key={r.id}><span className="grow">{r.farmerName}, {day(r.inspectionDate)} <Tag value="draft"/></span>
        <button className="outlined" onClick={() => setEditing(r)}>Continue</button></li>)}</ul></Section>}
      <Section title={editing ? `Draft for ${editing.farmerName}` : 'New report'} action={editing && <button type="button" className="outlined" onClick={() => setEditing(null)}>Start a new one</button>}>
        {!data.farmers.length ? <p className="empty">Reports are for farmers with a paid plan with you.</p> : <ReportForm key={editing?.id ?? 'new'} editing={editing} subjects={subjects} saving={action.saving} save={save}/>}
        {editing && <><PhotoInput path={`/supervisor/reports/${editing.id}/photos`} onDone={reload}/></>}
      </Section>
      <Section title="Sent reports">{data.reports.some(r => r.status === 'submitted') ? <ul className="rows">{data.reports.filter(r => r.status === 'submitted').map(r => <li key={r.id}><div className="grow"><Report report={r}/></div></li>)}</ul> : <p className="empty">None yet.</p>}</Section>
    </>}
  </Frame>
}

function ReportForm({editing, subjects, saving, save}) {
  const [send, setSend] = useState(false)
  return <Form button={send ? 'Send to farmer' : 'Save draft'} reset={false} saving={saving} submit={body => save(body, send)}
    initial={editing ? {...editing, compliance: editing.compliance.join(', ')} : {inspectionDate: todayIso(), score: 0}} fields={[
      ...(editing ? [] : [{name: 'subject', label: 'For', type: 'select', required: true, options: subjects, wide: true}]),
      {name: 'inspectionDate', label: 'Inspection date', type: 'date', required: true, max: todayIso()},
      {name: 'type', label: 'Inspection type', required: true, max: 40},
      {name: 'score', label: 'Score (0–100)', type: 'number', required: true, min: 0, max: 100, step: '1'},
      {name: 'followUpDate', label: 'Follow up on', type: 'date'},
      {name: 'priority', label: 'Priority', type: 'select', options: options(['low', 'medium', 'high'])},
      {name: 'compliance', label: 'Compliance items, comma separated'},
      {name: 'observations', label: 'Observations', type: 'textarea', max: 4000},
      {name: 'recommendations', label: 'Recommendations', type: 'textarea', max: 4000}
    ]}>
    <label className="tick"><input type="checkbox" checked={send} onChange={e => setSend(e.target.checked)}/>Send it to the farmer now. It cannot be changed afterwards.</label>
  </Form>
}

export const supervisorRoutes = [['farmer-details', <Farmers/>], ['my-schedule', <Schedule/>], ['inspections', <Inspections/>], ['issues', <Issues/>]]
  .map(([path, element]) => <Route key={path} path={'/supervisor/' + path} element={element}/>)
