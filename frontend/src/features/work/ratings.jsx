// Ratings of finished tasks and visits, what was received, and any penalties.
import React, {useState} from 'react'
import {Confirm, Form, Frame, Loading, Outcome, Section, Table, Tag, day, options, rupees, useAction, useRecord} from './shared'

const stars = r => `${r.average} / 10`

function Rate({item, action}) {
  return <details className="more-details"><summary>{item.name}: {item.about}</summary>
    <Form saving={action.saving} button="Submit rating" submit={values => {
      const {comment, ...scores} = values
      return action.run('/ratings', 'POST', {type: item.type, targetId: item.targetId, userId: item.userId, comment,
        scores: Object.fromEntries(Object.entries(scores).map(([k, v]) => [k, Number(v)]))}, 'Rating submitted.')
    }} fields={[
      ...item.parameters.map(([name, label]) => ({name, label: `${label} (1–10)`, type: 'number', step: '1', min: 1, max: 10, required: true})),
      {name: 'comment', label: 'Comment (optional)', type: 'textarea', max: 1000}
    ]}/>
  </details>
}

export function Ratings() {
  const {data, error, reload} = useRecord('/ratings')
  const action = useAction(reload)
  const history = (rows, who, empty) => <Table label={who} rows={rows} empty={empty} columns={[
    ['Date', r => day(r.createdAt)], [who, r => r.name], ['Score', stars], ['Comment', r => r.comment ?? '—']]}/>
  return <Frame title="Ratings" about="You can rate the people you finished a task or a visit with, once each.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <>
      <Section title="Your rating"><dl className="facts">
        <dt>Score</dt><dd>{data.profile.score} of {data.maxRating}</dd>
        <dt>Ratings received</dt><dd>{data.profile.total}{data.profile.average !== null && `, average ${data.profile.average} / 10`}</dd>
        <dt>Thresholds</dt><dd>Warning below {data.warningThreshold}, penalty below {data.severeThreshold}</dd>
      </dl></Section>
      <Section title="Waiting for your rating">{data.pending.length ? data.pending.map(item => <Rate key={item.type + item.targetId + item.userId} item={item} action={action}/>) : <p className="empty">Nothing to rate.</p>}</Section>
      <Section title="Received">{history(data.received, 'From', 'No ratings received yet.')}</Section>
      <Section title="Given">{history(data.given, 'To', 'You have not rated anyone yet.')}</Section>
      {data.penalties.length > 0 && <Section title="Penalties"><Table label="Penalties" rows={data.penalties} columns={[
        ['Date', p => day(p.createdAt)], ['Amount', p => rupees(p.amount)], ['Rating then', p => p.ratingAt], ['Status', p => <><Tag value={p.status}/>{p.reviewNote && <small>{p.reviewNote}</small>}</>]]}/></Section>}
    </>}
  </Frame>
}

const SETTINGS = [['warningThreshold', 'Warning below'], ['severeThreshold', 'Penalty below'], ['recentWeight', 'Weight of the newest rating (0.01–1)'],
  ['supervisorPenaltyAmount', 'Supervisor penalty (₹)'], ['farmerPenaltyAmount', 'Farmer penalty (₹)'], ['workerPenaltyAmount', 'Worker penalty (₹)']]

function Review({penalty, action}) {
  const [note, setNote] = useState('')
  const decide = decision => <Confirm label={decision === 'upheld' ? 'Uphold' : 'Waive'} title={`${decision === 'upheld' ? 'Uphold' : 'Waive'} penalty`}
    text={`${penalty.name}, ${rupees(penalty.amount)}. This decision is final.`} ready={note.trim().length > 0}
    action={() => action.run(`/admin/ratings/penalties/${penalty.id}`, 'POST', {decision, note}, 'Penalty reviewed.')}>
    <label>Reason<textarea value={note} onChange={e => setNote(e.target.value)} maxLength="500"/></label></Confirm>
  return <span className="rowActions">{decide('upheld')}{decide('waived')}</span>
}

export function RatingAdmin() {
  const {data, error, reload} = useRecord('/admin/ratings')
  const action = useAction(reload)
  return <Frame title="Ratings and penalties" about="Scores across accounts, penalty review and the rules behind them.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <>
      <Section title="Penalties"><Table label="Penalties" rows={data.penalties} empty="No penalties recorded." columns={[
        ['Date', p => day(p.createdAt)], ['Account', p => <>{p.name}<small>{p.role}</small></>], ['Amount', p => rupees(p.amount)], ['Rating', p => p.ratingAt],
        ['Review', p => p.status === 'assessed' ? <Review penalty={p} action={action}/> : <><Tag value={p.status}/><small>{p.reviewNote}</small></>]]}/></Section>
      <Section title="Scores"><Table label="Scores" rows={data.profiles} empty="Nobody has been rated yet." columns={[
        ['Account', p => <>{p.name}<small>{p.role}</small></>], ['Score', p => p.score], ['Ratings', p => p.total], ['Average', p => `${p.average} / 10`], ['Warnings', p => p.warnings]]}/></Section>
      <Section title="Recent ratings"><Table label="Recent ratings" rows={data.recent} empty="No ratings yet." columns={[
        ['Date', r => day(r.createdAt)], ['From', r => r.from], ['To', r => r.to], ['Score', stars], ['Comment', r => r.comment ?? '—']]}/></Section>
      <Section title="Rules"><Form saving={action.saving} button="Save rules" reset={false} initial={{...data.config, penaltyEnabled: data.config.penaltyEnabled ? 'yes' : 'no'}}
        submit={({penaltyEnabled, ...rest}) => action.run('/admin/ratings/config', 'PATCH', {...rest, penaltyEnabled: penaltyEnabled === 'yes'}, 'Rules saved.')} fields={[
          ...SETTINGS.map(([name, label]) => ({name, label, type: 'number', required: true})),
          {name: 'penaltyEnabled', label: 'Record penalties', type: 'select', required: true, options: options(['yes', 'no'])}
        ]}/></Section>
    </>}
  </Frame>
}
