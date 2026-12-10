import React, {useEffect, useState} from 'react'
import {Eye, EyeOff} from 'lucide-react'
import {Logo, Landscape} from '../../components/Art'
import {LANDING_URL} from '../../config/env'
import './auth.css'

export const digits = value => value.replace(/[\s+-]/g, '')
// Mirrors the server rules for quick feedback; the server remains the authority.
export const rules = {
  role: v => v ? '' : 'Choose how you will use FarmOps',
  name: v => v.trim() ? '' : 'Name is required',
  email: v => /^\S+@\S+\.\S+$/.test(v.trim()) ? '' : 'Please enter a valid email address',
  phone: v => /^[0-9]{10,15}$/.test(digits(v)) ? '' : 'Please enter a valid phone number (10-15 digits)',
  password: v => v.length < 8 ? 'Password must be at least 8 characters'
    : new TextEncoder().encode(v).length > 72 ? 'Password must be at most 72 characters'
    : v !== v.trim() ? 'Password cannot start or end with a space'
    : /[A-Za-z]/.test(v) && /[0-9]/.test(v) ? '' : 'Include at least one letter and one number'
}

// Returns the values and any problems, and focuses the first field with one.
export function check(form, checks) {
  const data = new FormData(form)
  const values = Object.fromEntries(Object.keys(checks).map(key => [key, data.get(key) ?? '']))
  const found = Object.fromEntries(Object.entries(values).map(([key, value]) => [key, checks[key](value, values)]).filter(([, text]) => text))
  const field = form.elements[Object.keys(found)[0]]
  ;(field?.[0] ?? field)?.focus()
  return {values, found, valid: !Object.keys(found).length}
}
export const fieldErrors = errors => Object.fromEntries((errors ?? []).map(e => [e.field, e.message]))

export function Field({name, label, error, hint, children, ...input}) {
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    <div className="control"><input id={name} name={name} aria-invalid={Boolean(error)} aria-describedby={error || hint ? name + '-note' : undefined} {...input}/>{children}</div>
    {(error || hint) && <small id={name + '-note'} className={error ? 'formError' : 'hint'}>{error || hint}</small>}
  </div>
}

export function PasswordField({name = 'password', label = 'Password', ...rest}) {
  const [visible, setVisible] = useState(false)
  return <Field name={name} label={label} type={visible ? 'text' : 'password'} {...rest}>
    <button type="button" onClick={() => setVisible(!visible)} aria-label={visible ? 'Hide password' : 'Show password'}>{visible ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
  </Field>
}

export function AuthLayout({title, children}) {
  useEffect(() => { document.title = title + ' · FarmOps' }, [title])
  return <div className="auth">
    <main id="content">
      <a className="authBrand" href={LANDING_URL} aria-label="FarmOps home"><Logo/></a>
      {children}
    </main>
    <div className="authArt" aria-hidden="true"><p>What’s next<br/>on the farm?</p><Landscape/></div>
  </div>
}
