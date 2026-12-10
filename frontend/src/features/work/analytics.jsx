// Role analytics. The server computes every figure; this only lays it out and exports it.
import React from 'react'
import {Link} from 'react-router-dom'
import {Frame, Loading, Section, rupees, useRecord} from './shared'
import './work.css'

const quote = value => `"${String(value ?? '').replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`
function download(table) {
  const url = URL.createObjectURL(new Blob([[table.columns, ...table.rows].map(r => r.map(quote).join(',')).join('\n')], {type: 'text/csv'}))
  Object.assign(document.createElement('a'), {href: url, download: table.title.toLowerCase().replaceAll(' ', '-') + '.csv'}).click()
  URL.revokeObjectURL(url)
}

function Report({table}) {
  const top = table.bar === undefined ? 0 : Math.max(...table.rows.map(r => Number(r[table.bar]) || 0), 0)
  return <Section title={table.title} action={table.rows.length > 0 && <button type="button" className="outlined" onClick={() => download(table)}>Export CSV</button>}>
    {!table.rows.length ? <p className="empty">No records yet.</p> : <div className="tableWrap" tabIndex="0" role="region" aria-label={table.title}><table className="table">
      <thead><tr>{table.columns.map(c => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{table.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j}>
        {cell === null ? '—' : table.money?.includes(j) ? rupees(cell) : cell}
        {j === table.bar && top > 0 && <span className="meter" aria-hidden="true" style={{width: `${(Math.max(0, cell) / top) * 100}%`}}/>}
      </td>)}</tr>)}</tbody>
    </table></div>}
  </Section>
}

export function Analytics() {
  const {data, error, reload} = useRecord('/analytics')
  return <Frame title="Analytics" about="Calculated from your own records.">
    <Loading data={data} error={error} retry={reload}/>
    {data && <>
      <Section title="Summary"><dl className="facts">{data.facts.map(([label, value, money]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value === null ? '—' : money ? rupees(value) : value}</dd></React.Fragment>)}</dl></Section>
      {data.tables.map(table => <Report key={table.title} table={table}/>)}
    </>}
  </Frame>
}

// The same figures, as a dashboard section.
export function AnalyticsSummary({to}) {
  const {data, error} = useRecord('/analytics')
  if (error) return <p className="formError" role="alert">{error}</p>
  if (!data) return <p role="status">Loading…</p>
  return <Section title="Your activity" action={<Link to={to}>Analytics</Link>}>
    <dl className="facts">{data.facts.map(([label, value, money]) => <React.Fragment key={label}><dt>{label}</dt><dd>{value === null ? '—' : money ? rupees(value) : value}</dd></React.Fragment>)}</dl>
  </Section>
}
