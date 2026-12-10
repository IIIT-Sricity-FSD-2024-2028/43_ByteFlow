// One server-sent stream per tab says "something changed"; screens then reload over the normal API.
import {useEffect, useRef} from 'react'
import {API_URL} from '../../config/env'

const listeners = new Set()
let source = null

export function useLive(onChange) {
  const latest = useRef(onChange)
  latest.current = onChange
  useEffect(() => {
    if (typeof EventSource === 'undefined') return
    const listen = () => latest.current()
    listeners.add(listen)
    if (!source) {
      source = new EventSource(`${API_URL}/events`, {withCredentials: true})
      source.onmessage = () => listeners.forEach(f => f())
    }
    return () => {
      listeners.delete(listen)
      if (!listeners.size) { source.close(); source = null }
    }
  }, [])
}
