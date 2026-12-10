import {useState} from 'react'
import {fieldErrors} from '../auth/form'

// Errors and messages for a form that saves through a thunk.
export function useForm() {
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState({})
  const [sending, setSending] = useState(false)
  // A field's error goes once its value changes.
  const clear = (...names) => setErrors(current => Object.fromEntries(Object.entries(current).filter(([name]) => !names.includes(name))))
  const reset = () => { setErrors({}); setMessage({}) }

  async function send(action, saved) {
    setMessage({})
    setSending(true)
    try {
      const result = await action()
      setErrors({})
      if (saved) setMessage({saved})
      return result
    } catch (error) {
      const found = fieldErrors(error?.errors)
      setErrors(found)
      // Problems that belong to no field are shown with the message.
      const general = (error?.errors ?? []).filter(e => e.field === 'application').map(e => e.message)
      setMessage({error: general.length ? [error.message, ...general].join(' ') : error?.errors ? 'Please correct the highlighted fields.' : error?.message ?? 'Could not save. Please try again.'})
    } finally {
      setSending(false)
    }
  }
  return {errors, setErrors, message, setMessage, sending, clear, reset, send}
}

