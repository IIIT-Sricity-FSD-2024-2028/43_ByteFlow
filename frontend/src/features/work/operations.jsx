// Operations oversight of farm work, and escalated issues.
import React from 'react'
import {Issues} from './issues'
import {Frame, Loading, Section, Table, Tag, day, useRecord} from './shared'

export function FarmOperations() {
  const {data, error, reload} = useRecord('/admin/farm-operations')
  const c = data?.counts
  return <Frame title="Farm operations" about="Work, visits and problems across farms.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Now"><dl className="facts">{[['Active employments', c.activeEmployments], ['Open tasks', c.openTasks], ['Unfinished tasks', c.unfinishedTasks], ['Open issues', c.openIssues],
        ['Escalations not acknowledged', c.unansweredEscalations], ['Visit requests waiting', c.pendingVisits], ['Wage payments pending', c.pendingWages]].map(([k, v]) => <React.Fragment key={k}><dt>{k}</dt><dd>{v}</dd></React.Fragment>)}</dl></Section>
      <Section title="Recent visit requests"><Table label="Visits" rows={data.visits} empty="No visits yet." columns={[
        ['Date', v => day(v.preferredDate)], ['Farmer', v => v.farmerName], ['Supervisor', v => v.supervisorName], ['Status', v => <Tag value={v.status}/>]]}/></Section>
    </>}
  </Frame>
}
export const Escalations = () => <Issues escalated/>
