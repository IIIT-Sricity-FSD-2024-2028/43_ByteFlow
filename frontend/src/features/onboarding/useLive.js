import {useLayoutEffect, useRef, useState} from 'react'

// Checks a form as it is filled in. check(values) returns {field: message}.
export function useLive(check) {
  const ref = useRef(null)
  const [state, setState] = useState({values: {}, found: null})
  const [touched, setTouched] = useState({})
  const [, setTick] = useState(0)
  // Read after every render, so values set by code (a map pin) are seen too.
  useLayoutEffect(() => {
    if (!ref.current) return
    const values = Object.fromEntries(new FormData(ref.current))
    const next = {values, found: check(values)}
    if (JSON.stringify(next) !== JSON.stringify(state)) setState(next)
  })
  const touch = name => name && setTouched(current => current[name] ? current : {...current, [name]: true})
  return {
    ref,
    values: state.values,
    valid: Boolean(state.found) && !Object.keys(state.found).length,
    first: Object.values(state.found ?? {})[0],
    shown: Object.fromEntries(Object.entries(state.found ?? {}).filter(([name]) => touched[name])),
    onInput: event => { touch(event.target.name); setTick(tick => tick + 1) },
    onBlur: event => touch(event.target.name)
  }
}
