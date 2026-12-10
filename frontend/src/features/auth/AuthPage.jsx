import React, {useState} from 'react'
import {useDispatch} from 'react-redux'
import {Link, useLocation} from 'react-router-dom'
import {login, register} from './authSlice'
import {PUBLIC_ROLES} from './roles'
import {AuthLayout, Field, PasswordField, check, digits, fieldErrors, rules} from './form'

const signInRules = {
  identifier: v => v.trim() ? '' : 'Email or phone number is required',
  password: v => v ? '' : 'Password is required'
}

export default function AuthPage({mode}) {
  const joining = mode === 'register'
  const dispatch = useDispatch()
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const notice = useLocation().state?.notice
  async function submit(event) {
    event.preventDefault()
    const {values, found, valid} = check(event.currentTarget, joining ? rules : signInRules)
    setErrors(found)
    setMessage('')
    if (!valid) return
    setBusy(true)
    const result = await dispatch(joining ? register({...values, phone: digits(values.phone)}) : login(values))
    // On success the router moves on and this page unmounts.
    if (result.error) {
      setBusy(false)
      setMessage(result.payload.message === 'Validation failed' ? '' : result.payload.message)
      setErrors(fieldErrors(result.payload.errors))
    }
  }
  const password = <PasswordField error={errors.password} autoComplete={joining ? 'new-password' : 'current-password'}
    hint={joining ? '8 or more characters, with a letter and a number' : undefined}/>

  return <AuthLayout title={joining ? 'Create your account' : 'Log in'}>
      <form onSubmit={submit} noValidate>
        <h1>{joining ? 'Create your account' : 'Welcome back'}</h1>
        <p className="lead">{joining ? 'Join your farm, your crew and your supervisor in one place.' : 'Log in to see what’s next on the farm.'}</p>
        {notice && !message && <p className="notice banner" role="status">{notice}</p>}
        {message && <p className="formError banner" role="alert">{message}</p>}
        {joining ? <>
          <fieldset aria-describedby={errors.role ? 'role-note' : undefined}>
            <legend>I am a</legend>
            <div className="roles">{PUBLIC_ROLES.map(([value, about]) => <label key={value}>
              <input type="radio" name="role" value={value}/><b>{value}</b><small>{about}</small>
            </label>)}</div>
            {errors.role && <small id="role-note" className="formError">{errors.role}</small>}
          </fieldset>
          <Field name="name" label="Full name" autoComplete="name" error={errors.name}/>
          <div className="two">
            <Field name="email" label="Email" type="email" autoComplete="email" error={errors.email}/>
            <Field name="phone" label="Phone number" type="tel" autoComplete="tel" error={errors.phone}/>
          </div>
          {password}
        </> : <>
          <Field name="identifier" label="Email or phone number" autoComplete="username" error={errors.identifier}/>
          {password}
          <Link className="forgot" to="/forgot-password">Forgot password?</Link>
        </>}
        <button className="primary" disabled={busy}>{busy ? 'Please wait…' : joining ? 'Create account' : 'Log in'}</button>
        <p className="switch">{joining ? <>Already have an account? <Link to="/login">Log in</Link></> : <>New to FarmOps? <Link to="/register">Create an account</Link></>}</p>
      </form>
  </AuthLayout>
}
