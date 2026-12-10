// State wage rules, entered from official sources. FarmOps ships none.
import React from 'react'
import {useSelector} from 'react-redux'
import {Confirm, Form, Frame, Loading, Outcome, Section, Table, day, rupees, todayIso, useAction, useRecord} from './shared'

const dash = (value, text = value) => value === null ? '—' : text

export function WageRules() {
  const {data, error, reload} = useRecord('/admin/wage-rules')
  const action = useAction(reload)
  const superAdmin = useSelector(s => s.auth.user.role === 'Superuser')
  return <Frame title="Wage rules" about="Minimum wage and overtime by state. A farm uses the rule of the state its location is in, from the date given.">
    <Loading data={data} error={error} retry={reload}/>
    <Outcome action={action}/>
    {data && <Section title="Recorded rules">
      <Table label="Wage rules" rows={data} empty="No rules are recorded, so wages are not checked against a minimum and no overtime premium is applied." columns={[
        ['State', r => r.state], ['From', r => day(r.effectiveFrom)], ['Minimum a day', r => dash(r.minimumDailyWage, rupees(r.minimumDailyWage))],
        ['Hours a day, week', r => `${r.dailyHours ?? 8}, ${r.weeklyHours ?? '—'}`], ['Overtime', r => dash(r.overtimeMultiplier, r.overtimeMultiplier + '× the hourly rate')],
        ['Source', r => r.source],
        ...(superAdmin ? [['', r => <Confirm label="Remove" title="Remove this rule" text={`Future calculations in ${r.state} will no longer use it. Wage records already made are not changed.`} action={() => action.run(`/admin/wage-rules/${r.id}`, 'DELETE', undefined, 'Rule removed.')}/>]] : [])
      ]}/>
    </Section>}
    {data && superAdmin && <Section title="Add a rule">
      <p className="hint">Enter only figures from a current official notification or Act, and cite it.</p>
      <Form saving={action.saving} button="Add rule" initial={{effectiveFrom: todayIso()}} submit={body => action.run('/admin/wage-rules', 'POST', body, 'Rule added.')} fields={[
        {name: 'state', label: 'State, as written in farm locations', required: true, max: 80},
        {name: 'effectiveFrom', label: 'Applies from', type: 'date', required: true},
        {name: 'minimumDailyWage', label: 'Minimum daily wage (₹)', type: 'number', min: 1},
        {name: 'dailyHours', label: 'Normal hours a day', type: 'number', min: 1, max: 12},
        {name: 'weeklyHours', label: 'Normal hours a week', type: 'number', min: 1, max: 84},
        {name: 'overtimeMultiplier', label: 'Overtime rate (times hourly)', type: 'number', min: 1, max: 4},
        {name: 'source', label: 'Source', required: true, min: 10, max: 300, wide: true}
      ]}/>
    </Section>}
  </Frame>
}
