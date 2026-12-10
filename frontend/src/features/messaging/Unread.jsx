import React from 'react'
import {useRecord} from '../staff/records'
import {useLive} from './live'
import './messages.css'

const SOURCES = {
  messages: ['/messages/contacts', rows => rows.reduce((n, c) => n + c.unread, 0)],
  notifications: ['/notifications', rows => rows.filter(n => !n.readAt).length]
}

export default function Unread({kind}) {
  const [path, count] = SOURCES[kind]
  const {data, reload} = useRecord(path)
  useLive(reload)
  const n = data ? count(data) : 0
  return n > 0 && <span className="unreadCount" aria-label={`${n} unread`}>{n > 99 ? '99+' : n}</span>
}
