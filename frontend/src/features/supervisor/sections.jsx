// The parts of the supervisor application. Each saves on its own.
import React, {useEffect, useState} from 'react'
import {useDispatch, useSelector} from 'react-redux'
import {Field} from '../auth/form'
import {restore} from '../auth/authSlice'
import LocationReview from '../onboarding/LocationReview'
import PlaceFields, {placePayload, placeRules} from '../onboarding/PlaceFields'
import {Select} from '../onboarding/controls'
import {STATES} from '../onboarding/options'
import {useForm} from '../onboarding/useForm'
import {useLive} from '../onboarding/useLive'
import {application} from '../portal/slices'
import {supervisorApi} from '../../services/portalApi'
import DocumentField from './DocumentField'
import {CERTIFICATIONS, CONSENT, ID_TYPES, PRIVACY, documentName} from './labels'
import {ID_FORMATS, certificationProblems, cleanId, digitsOnly, idProblem, qualificationProblems, today, yearsAgo} from './rules'

const GENDERS = ['Female', 'Male', 'Other', 'Prefer not to say']
const keep = (length) => event => { event.target.value = digitsOnly(event.target.value, length) }

// Continue stays disabled until the section's fields and documents are complete.
function Section({title, onSubmit, form, live, saving, ready = true, needs, action = 'Save and continue', children}) {
  const waiting = !ready || (live && !live.valid)
  return <form ref={live?.ref} className="panel setupForm" onSubmit={onSubmit} noValidate
    onInput={e => { form.clear(e.target.name); live?.onInput(e) }} onBlur={live?.onBlur}>
    <h2>{title}</h2>
    {children}
    {form.message.error && <p className="formError banner" role="alert">{form.message.error}</p>}
    {form.message.saved && <p className="notice banner" role="status">{form.message.saved}</p>}
    {waiting && <p className="hint needs">To continue: {live?.first ?? needs ?? 'complete the required details.'}</p>}
    <div className="setupActions"><button className="primary" disabled={saving || waiting}>{form.sending ? 'Saving…' : action}</button></div>
  </form>
}
// Server errors name the field with its section, for example "education.program".
const short = errors => Object.fromEntries(Object.entries(errors).map(([key, value]) => [key.split('.').pop(), value]))
const attached = (data, docType, entryKey) => data.documents.some(d => d.docType === docType && (entryKey === undefined || d.entryKey === entryKey) && !data.refused.includes(d.id))
const aboutProblems = v => Object.fromEntries(Object.entries({
  name: v.name?.trim().length >= 2 ? '' : 'Name must be at least 2 characters',
  phone: /^[0-9]{10,15}$/.test(v.phone) ? '' : 'Enter a phone number of 10 to 15 digits'
}).filter(([, text]) => text))

export function About({data: {account}, saving, next}) {
  const dispatch = useDispatch(), form = useForm(), live = useLive(aboutProblems)
  const errors = {...live.shown, ...form.errors}
  async function submit(event) {
    event.preventDefault()
    if (await form.send(async () => {
      const saved = await dispatch(application.about(live.values)).unwrap()
      await dispatch(restore()).unwrap()
      return saved
    })) next()
  }
  return <Section title="About you" onSubmit={submit} form={form} live={live} saving={saving}>
    <Field name="name" label="Full name" autoComplete="name" defaultValue={account.name} maxLength={80} error={errors.name}/>
    <Field name="email" label="Email" defaultValue={account.email} readOnly hint="Your sign-in email, from registration"/>
    <Field name="phone" label="Phone number" type="tel" inputMode="numeric" autoComplete="tel" defaultValue={account.phone ?? ''} onInput={keep(15)} error={errors.phone}/>
  </Section>
}

export function Qualifications({data, saving, next}) {
  const dispatch = useDispatch(), form = useForm(), live = useLive(qualificationProblems)
  const {draft} = data
  const {personal = {}, education = {}, experience = {}} = draft
  const [reference, setReference] = useState({degrees: [], institutions: []})
  useEffect(() => { supervisorApi.reference().then(setReference, () => {}) }, [])
  const e = {...live.shown, ...short(form.errors)}
  const level = live.values.degreeLevel
  const certified = attached(data, 'DEGREE_CERTIFICATE')

  async function submit(event) {
    event.preventDefault()
    const v = live.values
    if (await form.send(() => dispatch(application.qualifications({
      personal: {dob: v.dob, gender: v.gender},
      education: {degreeLevel: v.degreeLevel, program: v.program, specialization: v.specialization, institutionName: v.institutionName, state: v.state, graduationYear: Number(v.graduationYear)},
      experience: {years: Number(v.years), employer: v.employer, startDate: v.startDate, skills: v.skills}
    })).unwrap())) next()
  }
  return <Section title="Qualifications and experience" onSubmit={submit} form={form} live={live} saving={saving} ready={certified} needs="upload your degree certificate.">
    <div className="two">
      <Field name="dob" label="Date of birth" type="date" min={yearsAgo(71)} max={yearsAgo(18)} defaultValue={personal.dob ?? ''} error={e.dob}/>
      <Select name="gender" label="Gender (optional)" options={GENDERS} placeholder="Not set" value={personal.gender}/>
    </div>
    <div className="two">
      <Select name="degreeLevel" label="Degree level" options={['UG', 'PG', 'PhD', 'Diploma']} placeholder="Select" value={education.degreeLevel} error={e.degreeLevel}/>
      <Field name="graduationYear" label="Graduation year" inputMode="numeric" onInput={keep(4)} defaultValue={education.graduationYear ?? ''} error={e.graduationYear}/>
    </div>
    <Field name="program" label="Degree programme" list="programs" defaultValue={education.program ?? ''} maxLength={200} error={e.program}/>
    <datalist id="programs">{[...new Set(reference.degrees.filter(d => !level || d.level === level).map(d => d.program))].map(p => <option key={p} value={p}/>)}</datalist>
    <Field name="specialization" label={level === 'PG' || level === 'PhD' ? 'Specialization' : 'Specialization (optional)'} defaultValue={education.specialization ?? ''} maxLength={200} error={e.specialization}/>
    <Field name="institutionName" label="Institution" list="institutions" defaultValue={education.institutionName ?? ''} maxLength={200} error={e.institutionName} hint="Choose from the list, or type the full name if it is not listed"/>
    <datalist id="institutions">{reference.institutions.map(i => <option key={i.name + i.state} value={i.name}>{i.state}</option>)}</datalist>
    <Select name="state" label="State of the institution" options={STATES} placeholder="Select state" value={education.state} error={e.state}/>
    <DocumentField data={data} docType="DEGREE_CERTIFICATE" label="Degree certificate" required error={form.errors.DEGREE_CERTIFICATE}/>
    <div className="two">
      <Field name="years" label="Years of professional experience" inputMode="numeric" onInput={keep(2)} defaultValue={experience.years ?? ''} error={e.years}/>
      <Field name="startDate" label="Employment start date" type="date" max={today()} defaultValue={experience.startDate ?? ''} error={e.startDate}/>
    </div>
    <Field name="employer" label="Employer" defaultValue={experience.employer ?? ''} maxLength={200} error={e.employer} hint="Employer and start date are needed if you have experience"/>
    <Field name="skills" label="Skills (optional)" defaultValue={experience.skills ?? ''} maxLength={300}/>
    <DocumentField data={data} docType="EXPERIENCE_CERTIFICATE" label="Experience certificate"/>
  </Section>
}

const blank = (id, type) => ({id, type, name: '', issuer: '', issueDate: '', expiryDate: '', description: ''})
const newId = () => 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)

// Saved entries, plus an entry for any certificate uploaded before its entry was saved.
function certificationEntries({draft, documents}) {
  const list = draft.certifications?.map(c => ({...blank(c.id, c.type), ...c})) ?? []
  for (const d of documents) {
    if (d.docType === 'CERTIFICATE' && !list.some(c => c.id === d.entryKey)) list.push(blank(d.entryKey, d.entryKey === 'cca' ? 'CCA' : 'AGRONOMY'))
  }
  if (!list.some(c => c.type === 'CCA')) list.unshift(blank(list.some(c => c.id === 'cca') ? newId() : 'cca', 'CCA'))
  return list
}

export function Certifications({data, saving, next}) {
  const dispatch = useDispatch(), form = useForm()
  const [list, setList] = useState(() => certificationEntries(data))
  const [touched, setTouched] = useState({})
  const problems = certificationProblems(list)
  const unproven = list.some(c => c.type === 'CCA' && !attached(data, 'CERTIFICATE', c.id))
  const change = (index, key) => event => {
    form.clear(`certifications.${index}.${key}`)
    setTouched(t => ({...t, [`certifications.${index}.${key}`]: true}))
    setList(list.map((c, i) => i === index ? {...c, [key]: event.target.value} : c))
  }
  async function drop(index) {
    const file = data.documents.find(d => d.docType === 'CERTIFICATE' && d.entryKey === list[index].id)
    if (file && !await form.send(() => dispatch(application.remove(file.id)).unwrap())) return
    setList(list.filter((_, i) => i !== index))
    setTouched({})
    form.reset()
  }
  async function submit(event) {
    event.preventDefault()
    if (await form.send(() => dispatch(application.certifications({certifications: list})).unwrap())) next()
  }
  return <Section title="Certifications" onSubmit={submit} form={form} saving={saving}
    ready={!Object.keys(problems).length && !unproven} needs={Object.values(problems)[0] ?? 'upload your CCA certificate.'}>
    <p className="hint">The Certified Crop Advisor (CCA) certification and its certificate are required. You can add up to five.</p>
    {list.map((cert, index) => {
      const input = (key, label, extra = {}) => {
        const name = `certifications.${index}.${key}`
        return <Field name={name} label={label} value={cert[key]} onChange={change(index, key)} onBlur={() => setTouched(t => ({...t, [name]: true}))}
          error={form.errors[name] || (touched[name] ? problems[name] : '')} {...extra}/>
      }
      return <fieldset className="cert" key={cert.id}>
        <legend>Certification {index + 1}</legend>
        <Select name={`certifications.${index}.type`} label="Type" options={CERTIFICATIONS} value={cert.type} onChange={change(index, 'type')}/>
        {input('issuer', 'Issuing authority', {maxLength: 200})}
        <div className="two">{input('issueDate', 'Issue date', {type: 'date', max: today()})}{input('expiryDate', 'Expiry date (optional)', {type: 'date', min: today()})}</div>
        {input('name', 'Certificate name (optional)', {maxLength: 200})}
        <DocumentField data={data} docType="CERTIFICATE" entryKey={cert.id} label={cert.type === 'CCA' ? 'CCA certificate' : 'Certificate'}
          required={cert.type === 'CCA'} error={form.errors[`certificate.${cert.id}`]}/>
        {list.length > 1 && <button type="button" className="outlined" onClick={() => drop(index)} disabled={saving}>Remove certification {index + 1}</button>}
      </fieldset>
    })}
    {list.length < 5 && <button type="button" className="outlined" onClick={() => setList([...list, blank(newId(), 'AGRONOMY')])}>Add a certification</button>}
  </Section>
}

export function Identity({data, saving, next}) {
  const dispatch = useDispatch(), form = useForm()
  const saved = data.draft.identity
  const [type, setType] = useState(saved?.governmentIdType ?? '')
  const [number, setNumber] = useState('')
  const [note, setNote] = useState('')
  const kept = Boolean(saved) && saved.governmentIdType === type && !number
  const problem = !type ? 'choose an ID type.' : kept ? '' : idProblem(type, number)
  const proof = Boolean(type) && attached(data, 'GOVERNMENT_ID', type)
  const name = ID_TYPES.find(t => t[0] === type)?.[1]

  function typed(event) {
    const cleaned = cleanId(type, event.target.value)
    setNumber(cleaned.value)
    setNote(cleaned.note)
  }
  async function submit(event) {
    event.preventDefault()
    // A number already on file is kept unless a new one is typed.
    if (kept) return next()
    if (await form.send(() => dispatch(application.identity({governmentIdType: type, governmentIdNumber: number})).unwrap())) {
      setNumber('')
      next()
    }
  }
  return <Section title="Government ID" onSubmit={submit} form={form} saving={saving} ready={!problem && proof}
    needs={problem || `upload your ${name} document.`}>
    {saved && <p className="notice">Saved: {ID_TYPES.find(t => t[0] === saved.governmentIdType)?.[1]} {saved.masked}. Leave the number empty to keep it.</p>}
    <Select name="governmentIdType" label="ID type" options={ID_TYPES} placeholder="Select" value={saved?.governmentIdType} error={form.errors.governmentIdType}
      onChange={event => { setType(event.target.value); setNumber(''); setNote('') }}/>
    {type && <>
      <Field name="governmentIdNumber" label={type === 'AADHAAR' ? 'Aadhaar number' : name + ' number'} autoComplete="off" spellCheck={false}
        inputMode={type === 'AADHAAR' ? 'numeric' : 'text'} value={number} onChange={typed}
        error={form.errors.governmentIdNumber || (number ? idProblem(type, number) : '') || note}
        hint={ID_FORMATS[type].hint + '. Only the last four characters are shown once saved.'}/>
      <p className="hint">We check that the number is well formed. This is not official identity verification.</p>
      <DocumentField data={data} docType="GOVERNMENT_ID" entryKey={type} label={type === 'AADHAAR' ? 'Aadhaar card' : name + ' document'} required error={form.errors.GOVERNMENT_ID}/>
    </>}
  </Section>
}

export function WorkplaceSection({data: {workplace}, saving, next, editing}) {
  const dispatch = useDispatch(), form = useForm()
  const live = useLive(v => Object.fromEntries(Object.entries(placeRules).map(([key, rule]) => [key, rule(v[key] ?? '')]).filter(([, text]) => text)))
  const [review, setReview] = useState(null)
  function submit(event) {
    event.preventDefault()
    setReview(placePayload(live.values))
    window.scrollTo(0, 0)
  }
  async function confirm() {
    const saved = await form.send(() => dispatch(application.workplace(review)).unwrap(), editing && 'Your workplace is saved.')
    setReview(null)
    if (saved) next?.()
  }
  return <>
    {review && <LocationReview noun="workplace" location={review} saving={saving} onChange={() => setReview(null)} onConfirm={confirm}/>}
    <div hidden={Boolean(review)}>
      <Section title="Workplace location" onSubmit={submit} form={form} live={live} saving={saving} action="Review location">
        <PlaceFields noun="workplace" location={workplace} errors={{...live.shown, ...form.errors}} clear={form.clear} sharing="Your workplace area and phone number are shown to farmers once you are verified."/>
      </Section>
    </div>
  </>
}

export function Documents({data, saving, next}) {
  const done = data.steps.documents
  return <section className="panel setupForm">
    <h2>Photographs and other documents</h2>
    <p className="hint">Only you and the verification team can open your documents.</p>
    <DocumentField data={data} docType="PASSPORT_PHOTO" label="Passport photograph" required image hint="PNG or JPG, at least 600 × 600 pixels, up to 2 MB"/>
    <DocumentField data={data} docType="LIVE_SELFIE" label="Live selfie" required image camera/>
    <DocumentField data={data} docType="OTHER" label="Other supporting document" multiple/>
    {!done && <p className="hint needs">To continue: upload your passport photograph and live selfie.</p>}
    <div className="setupActions"><button type="button" className="primary" onClick={next} disabled={saving || !done}>Continue to review</button></div>
  </section>
}

export function ReviewAndSubmit({data}) {
  const dispatch = useDispatch(), form = useForm()
  const {saving} = useSelector(s => s.application)
  const [accepted, setAccepted] = useState(false)
  const {account, draft: {personal, education, experience, certifications, identity}, workplace, documents, missing} = data
  async function submit(event) {
    event.preventDefault()
    await form.send(() => dispatch(application.submit({accepted, version: '2026-11'})).unwrap())
    window.scrollTo(0, 0)
  }
  return <Section title="Review and submit" onSubmit={submit} form={form} saving={saving} action={data.version ? 'Submit again' : 'Submit for verification'}
    ready={!missing.length && accepted} needs={missing.length ? 'finish the items listed above.' : 'accept the declaration.'}>
    {missing.length > 0 && <div className="warning" role="status"><p><strong>Still needed:</strong></p><ul>{missing.map(item => <li key={item}>{item}</li>)}</ul></div>}
    <dl className="facts">
      <dt>Name</dt><dd>{account.name}, {account.email}, {account.phone}</dd>
      <dt>Date of birth</dt><dd>{personal?.dob ?? '—'}</dd>
      <dt>Education</dt><dd>{education ? `${education.degreeLevel}, ${education.program}, ${education.institutionName} (${education.graduationYear})` : '—'}</dd>
      <dt>Experience</dt><dd>{experience ? `${experience.years} year(s)${experience.employer ? ', ' + experience.employer : ''}` : '—'}</dd>
      <dt>Certifications</dt><dd>{certifications?.map(c => `${c.type}, ${c.issuer}`).join('; ') ?? '—'}</dd>
      <dt>Government ID</dt><dd>{identity?.masked ?? '—'}</dd>
      <dt>Workplace</dt><dd>{workplace ? `${workplace.villageTown}, ${workplace.district}, ${workplace.state}` : '—'}</dd>
      <dt>Documents</dt><dd>{documents.length ? documents.map(d => <div key={d.id}><a href={supervisorApi.documentUrl(d.id)} target="_blank" rel="noreferrer">{documentName(d, certifications)}</a></div>) : '—'}</dd>
    </dl>
    <details className="more-details"><summary>Privacy notice</summary><p className="privacy">{PRIVACY}</p></details>
    <label className="consent"><input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)}/>{CONSENT}</label>
  </Section>
}
