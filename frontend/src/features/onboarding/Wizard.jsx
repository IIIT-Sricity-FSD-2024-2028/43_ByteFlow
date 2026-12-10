import React, {useState} from 'react'
import {useDispatch} from 'react-redux'
import {restore} from '../auth/authSlice'
import {check} from '../auth/form'
import LocationReview from './LocationReview'
import {StepBar} from './controls'
import {useForm} from './useForm'

// Saved-per-step profile setup. steps: [{id, label, rules, payload, save, Fields, refresh}]; the last is a location.
export default function Wizard({steps, data, saving, noun, onDone}) {
  const dispatch = useDispatch()
  const firstOpen = steps.findIndex(({id}) => !data.steps[id])
  // Resume at the first unfinished step; a finished profile opens at the start for editing.
  const [step, setStep] = useState(Math.max(firstOpen, 0))
  const [review, setReview] = useState(null)
  const {errors, setErrors, message, setMessage, clear, reset, send} = useForm()
  const {id, label, rules, payload, save, Fields, refresh} = steps[step]
  const last = step === steps.length - 1
  const go = index => { setStep(index); reset(); setReview(null); window.scrollTo(0, 0) }

  function submit(event) {
    event.preventDefault()
    const {values, found, valid} = check(event.currentTarget, rules)
    const more = steps[step].validate?.(event.currentTarget) ?? {}
    setErrors({...found, ...more})
    setMessage({})
    if (!valid || Object.keys(more).length) return
    const body = payload(values, event.currentTarget)
    // A location is saved only after it has been confirmed.
    if (last) { setReview(body); window.scrollTo(0, 0) }
    else persist(body)
  }
  async function persist(body) {
    const result = await send(async () => {
      const saved = await dispatch(save(body)).unwrap()
      // The account's name and onboarding flags live on the signed-in user.
      if (refresh) await dispatch(restore()).unwrap()
      return saved
    })
    if (!result) return setReview(null)
    if (!last) return go(step + 1)
    const note = onDone(result)
    if (note) { setReview(null); setMessage({saved: note}) }
  }

  return <>
    <StepBar current={step} onGo={go} disabled={saving}
      steps={steps.map((s, index) => ({id: s.id, label: s.label, done: data.steps[s.id], locked: firstOpen !== -1 && index > firstOpen}))}/>
    {review && <LocationReview noun={noun} location={review} saving={saving} error={message.error}
      onChange={() => { setReview(null); setMessage({}) }} onConfirm={() => persist(review)}/>}
    <form key={id} hidden={Boolean(review)} className="panel setupForm" onSubmit={submit} onInput={e => clear(e.target.name)} noValidate>
      <h2>{label}</h2>
      <Fields data={data} errors={errors} clear={clear}/>
      {message.error && <p className="formError banner" role="alert">{message.error}</p>}
      {message.saved && <p className="notice banner" role="status">{message.saved}</p>}
      <div className="setupActions">
        {step > 0 && <button type="button" className="outlined" onClick={() => go(step - 1)} disabled={saving}>Back</button>}
        <button className="primary" disabled={saving}>{saving ? 'Saving…' : last ? 'Review location' : 'Save and continue'}</button>
      </div>
    </form>
  </>
}
