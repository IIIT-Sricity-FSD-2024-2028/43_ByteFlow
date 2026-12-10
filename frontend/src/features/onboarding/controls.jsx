import React from 'react'
import {Check} from 'lucide-react'

export function Select({name, label, options, placeholder, value, error, ...rest}) {
  return <div className="field">
    <label htmlFor={name}>{label}</label>
    <select id={name} name={name} defaultValue={value ?? ''} aria-invalid={Boolean(error)} {...rest}>
      {placeholder && <option value="">{placeholder}</option>}
      {options.map(option => Array.isArray(option) ? <option key={option[0]} value={option[0]}>{option[1]}</option> : <option key={option}>{option}</option>)}
    </select>
    {error && <small className="formError">{error}</small>}
  </div>
}

// steps: [{id, label, done, locked}]
export function StepBar({steps, current, onGo, disabled}) {
  return <ol className="steps">{steps.map(({id, label, done, locked}, index) => <li key={id} className={done ? 'done' : ''}>
    <button type="button" onClick={() => onGo(index)} disabled={disabled || locked} aria-current={index === current ? 'step' : undefined}>
      <span>{done && index !== current ? <Check size={16}/> : index + 1}</span>{label}
    </button>
  </li>)}</ol>
}
