import React, {useState} from 'react'
import {authApi} from '../../services/authApi'
import {PasswordField, check, fieldErrors, rules} from './form'

const changeRules = {
  currentPassword: v => v ? '' : 'Current password is required',
  newPassword: (v, all) => rules.password(v) || (v === all.currentPassword ? 'Choose a password different from the current one' : ''),
  confirm: (v, all) => v === all.newPassword ? '' : 'Passwords do not match'
}

export default function ChangePassword() {
  const [errors, setErrors] = useState({})
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)

  async function submit(event) {
    event.preventDefault()
    const form = event.currentTarget
    const {values: {currentPassword, newPassword}, found, valid} = check(form, changeRules)
    setErrors(found)
    setResult(null)
    if (!valid) return
    setBusy(true)
    try {
      await authApi.changePassword({currentPassword, newPassword})
      form.reset()
      setResult({text: 'Password updated. Your other devices have been signed out.'})
    } catch (error) {
      setErrors(fieldErrors(error.errors))
      if (!error.errors) setResult({failed: true, text: error.message})
    }
    setBusy(false)
  }

  return <form className="passwordForm" onSubmit={submit} noValidate>
    <h2>Change password</h2>
    <PasswordField name="currentPassword" label="Current password" autoComplete="current-password" error={errors.currentPassword}/>
    <PasswordField name="newPassword" label="New password" autoComplete="new-password" error={errors.newPassword} hint="8 or more characters, with a letter and a number"/>
    <PasswordField name="confirm" label="Confirm new password" autoComplete="new-password" error={errors.confirm}/>
    {result && <p className={result.failed ? 'formError' : 'notice'} role={result.failed ? 'alert' : 'status'}>{result.text}</p>}
    <button className="primary" disabled={busy}>{busy ? 'Please wait…' : 'Update password'}</button>
  </form>
}
