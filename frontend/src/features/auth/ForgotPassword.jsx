import React, {useState} from 'react'
import {Link, useNavigate} from 'react-router-dom'
import {authApi} from '../../services/authApi'
import {AuthLayout, Field, PasswordField, check, digits, fieldErrors, rules} from './form'

const requestRules = {identifier: v => v.trim() ? '' : 'Email or phone number is required'}
const resetRules = {
  code: v => /^[0-9]{6}$/.test(v.trim()) ? '' : 'Enter the 6-digit reset code',
  newPassword: rules.password,
  confirm: (v, all) => v === all.newPassword ? '' : 'Passwords do not match'
}
const notices = {
  console: 'Development mode: email is not set up. If an account exists, its code is printed in the API terminal.',
  unconfigured: 'This server cannot send reset codes yet. Please contact an administrator.'
}

// Two steps: ask for a code, then use it to choose a new password.
export default function ForgotPassword() {
  const navigate = useNavigate()
  const [sent, setSent] = useState(null)
  const [errors, setErrors] = useState({})
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const {values, found, valid} = check(event.currentTarget, sent ? resetRules : requestRules)
    setErrors(found)
    setMessage('')
    if (!valid) return
    setBusy(true)
    try {
      if (sent) {
        await authApi.resetPassword({identifier: sent.identifier, code: values.code.trim(), newPassword: values.newPassword})
        return navigate('/login', {replace: true, state: {notice: 'Password reset. Log in with your new password.'}})
      }
      const identifier = values.identifier.trim()
      const result = await authApi.forgotPassword({identifier: identifier.includes('@') ? identifier : digits(identifier)})
      setSent({identifier, delivery: result.delivery})
    } catch (error) {
      setErrors(fieldErrors(error.errors))
      setMessage(error.errors ? '' : error.message)
    }
    setBusy(false)
  }

  return <AuthLayout title="Reset your password">
    {/* Keyed so the first step's input is not reused as the code box. */}
    <form key={sent ? 'reset' : 'request'} onSubmit={submit} noValidate>
      <h1>Reset password</h1>
      <p className="lead">{sent ? 'Enter the 6-digit code and choose a new password. The code lasts 15 minutes.' : 'We’ll send a 6-digit code to your account’s email address.'}</p>
      {sent && <p className="notice banner" role="status">{notices[sent.delivery] ?? 'If an account exists, a 6-digit code was sent to its email address.'}</p>}
      {message && <p className="formError banner" role="alert">{message}</p>}
      {sent ? <>
        <Field name="code" label="Reset code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} error={errors.code}/>
        <PasswordField name="newPassword" label="New password" autoComplete="new-password" error={errors.newPassword} hint="8 or more characters, with a letter and a number"/>
        <PasswordField name="confirm" label="Confirm new password" autoComplete="new-password" error={errors.confirm}/>
      </> : <Field name="identifier" label="Email or phone number" autoComplete="username" error={errors.identifier}/>}
      <button className="primary" disabled={busy}>{busy ? 'Please wait…' : sent ? 'Reset password' : 'Send code'}</button>
      <p className="switch">{sent && <><button type="button" className="linkButton" onClick={() => { setSent(null); setErrors({}); setMessage('') }}>Request a new code</button> · </>}<Link to="/login">Back to log in</Link></p>
    </form>
  </AuthLayout>
}
