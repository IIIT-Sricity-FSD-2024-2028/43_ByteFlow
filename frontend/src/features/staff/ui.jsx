import React, {useState} from 'react'
import {useSearchParams} from 'react-router-dom'
import {roleLabels} from '../auth/roles'
import {day} from '../supervisor/labels'

export const STAFF = ['SupervisorVerificationAdmin', 'OperationsAdmin', 'TechnicalAdmin', 'CustomerCareAgent', 'Superuser']
export const ACCOUNT_STATUS = {active: ['Active', 'good'], PENDING_VERIFICATION: ['Awaiting verification', 'wait'], pending: ['Pending', 'wait'], blocked: ['Suspended', 'bad']}
export const AGREEMENT_STATUS = {pending: ['Waiting', 'wait'], changes_requested: ['Changes requested', 'wait'], accepted: ['Accepted', 'good'], rejected: ['Declined', 'bad'], expired: ['Expired', 'bad'], cancelled: ['Cancelled', 'bad']}
export const PAYMENT_STATUS = {pending: ['Not finished', 'wait'], succeeded: ['Succeeded', 'good'], failed: ['Failed', 'bad'], cancelled: ['Cancelled', 'bad'], refunded: ['Refunded', 'wait']}

export const StatusTag = ({value, map}) => <span className={'tag ' + (map[value]?.[1] ?? '')}>{map[value]?.[0] ?? value}</span>
export const roleName = role => roleLabels[role] ?? role ?? '—'
export const when = value => value ? `${day(value)}, ${new Date(value).toLocaleTimeString('en-IN', {hour: '2-digit', minute: '2-digit'})}` : '—'

export function Loading({data, error, retry}) {
  if (error) return <p className="formError banner" role="alert">{error} <button className="outlined" onClick={retry}>Try again</button></p>
  return data ? null : <p role="status">Loading…</p>
}

export function Outcome({action}) {
  return <>
    {action.error && <p className="formError banner" role="alert">{action.error}</p>}
    {action.done && <p className="notice banner" role="status">{action.done}</p>}
  </>
}

// columns: [[heading, row => cell]]
export function Table({columns, rows, label, empty = 'Nothing to show.'}) {
  if (!rows.length) return <p className="empty">{empty}</p>
  return <div className="tableWrap" tabIndex="0" role="region" aria-label={label}><table className="table">
    <thead><tr>{columns.map(([heading]) => <th key={heading} scope="col">{heading}</th>)}</tr></thead>
    <tbody>{rows.map((row, i) => <tr key={row.id ?? i}>{columns.map(([heading, cell]) => <td key={heading}>{cell(row)}</td>)}</tr>)}</tbody>
  </table></div>
}

// Filters live in the address, so going back keeps them.
export function useFilters() {
  const [params, setParams] = useSearchParams()
  const set = changes => {
    const next = new URLSearchParams(params)
    if (!('page' in changes)) next.delete('page')
    for (const [key, value] of Object.entries(changes)) value ? next.set(key, value) : next.delete(key)
    setParams(next, {replace: true})
  }
  return {values: Object.fromEntries(params), query: params.size ? '?' + params : '', set}
}

export function Search({filters, name = 'search', label = 'Search', placeholder}) {
  const [text, setText] = useState(filters.values[name] ?? '')
  return <form className="searchForm" role="search" onSubmit={e => { e.preventDefault(); filters.set({[name]: text.trim()}) }}>
    <label>{label}<input type="search" value={text} placeholder={placeholder} onChange={e => setText(e.target.value)}/></label>
    <button className="outlined">Search</button>
  </form>
}

export function Select({filters, name, label, options}) {
  return <label>{label}<select value={filters.values[name] ?? ''} onChange={e => filters.set({[name]: e.target.value})}>
    <option value="">All</option>
    {options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
  </select></label>
}

export function Pager({data, filters}) {
  if (!data?.total) return null
  const pages = Math.ceil(data.total / data.pageSize)
  return <nav className="pager" aria-label="Pages">
    <span>{data.total} record{data.total === 1 ? '' : 's'}{pages > 1 && ` · page ${data.page} of ${pages}`}</span>
    {pages > 1 && <>
      <button className="outlined" disabled={data.page <= 1} onClick={() => filters.set({page: String(data.page - 1)})}>Previous</button>
      <button className="outlined" disabled={data.page >= pages} onClick={() => filters.set({page: String(data.page + 1)})}>Next</button>
    </>}
  </nav>
}
