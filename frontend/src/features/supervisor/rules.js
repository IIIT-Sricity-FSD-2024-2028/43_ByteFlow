// Live checks that mirror backend/src/supervisor/rules.ts. The server remains the authority.
const D = ['0123456789', '1234067895', '2340178956', '3401289567', '4012395678', '5987604321', '6598710432', '7659821043', '8765932104', '9876543210']
const P = ['0123456789', '1576283094', '5803796142', '8916043527', '9453126870', '4286573901', '2793806415', '7046913258']
export const verhoeffValid = digits => [...digits].reverse().reduce((check, digit, i) => Number(D[check][Number(P[i % 8][Number(digit)])]), 0) === 0

export const ID_FORMATS = {
  AADHAAR: {length: 12, hint: '12 digits, not starting with 0 or 1', pattern: /^[2-9][0-9]{11}$/},
  PAN: {length: 10, hint: 'Five letters, four digits, one letter: ABCDE1234F', pattern: /^[A-Z]{5}[0-9]{4}[A-Z]$/},
  PASSPORT: {length: 8, hint: 'One letter and seven digits: A1234567', pattern: /^[A-Z][0-9]{7}$/},
  DRIVING_LICENSE: {length: 15, hint: 'Two letters and 11 to 13 digits', pattern: /^[A-Z]{2}[0-9]{11,13}$/},
  VOTER_ID: {length: 10, hint: 'Three letters and seven digits: ABC1234567', pattern: /^[A-Z]{3}[0-9]{7}$/}
}

export const digitsOnly = (value, length) => value.replace(/\D/g, '').slice(0, length)

// What is kept from typed or pasted text, and what to say about anything dropped.
export function cleanId(type, raw) {
  const aadhaar = type === 'AADHAAR'
  const compact = raw.toUpperCase().replace(/[\s-]/g, '')
  const allowed = compact.replace(aadhaar ? /\D/g : /[^A-Z0-9]/g, '')
  const length = ID_FORMATS[type]?.length ?? 15
  const note = allowed.length < compact.length ? (aadhaar ? 'Only digits are accepted.' : 'Only letters and digits are accepted.')
    : allowed.length > length ? `Only the first ${length} characters were kept. Check the number.` : ''
  return {value: allowed.slice(0, length), note}
}

export function idProblem(type, value) {
  if (!value) return 'Enter your ID number'
  if (type !== 'AADHAAR') return ID_FORMATS[type]?.pattern.test(value) ? '' : 'Format: ' + (ID_FORMATS[type]?.hint ?? 'choose an ID type')
  if (/^[01]/.test(value)) return 'Aadhaar cannot start with 0 or 1.'
  if (value.length !== 12) return `Aadhaar must be 12 digits (${value.length} entered).`
  return verhoeffValid(value) ? '' : 'This is not a valid Aadhaar number. Check the digits.'
}

export const today = () => new Date().toISOString().slice(0, 10)
export const yearsAgo = years => (Number(today().slice(0, 4)) - years) + today().slice(4)
const only = problems => Object.fromEntries(Object.entries(problems).filter(([, text]) => text))

export function qualificationProblems(v) {
  const year = Number(today().slice(0, 4)), graduated = Number(v.graduationYear), born = Number(v.dob?.slice(0, 4))
  const level = v.degreeLevel, minimumAge = level === 'PG' ? 20 : level === 'PhD' ? 22 : 17
  const years = Number(v.years)
  return only({
    dob: !v.dob ? 'Enter your date of birth' : v.dob > yearsAgo(18) ? 'You must be at least 18 years old.' : v.dob < yearsAgo(71) ? 'Age above 70 years is not eligible.' : '',
    degreeLevel: level ? '' : 'Choose a degree level',
    graduationYear: !/^\d{4}$/.test(v.graduationYear) ? 'Enter your graduation year'
      : graduated < 1950 || graduated > year ? `Enter a year from 1950 to ${year}.`
      : born && graduated < born + minimumAge ? `Too early for your date of birth: ${born + minimumAge} or later.` : '',
    program: v.program?.trim().length >= 2 ? '' : 'Enter your degree programme',
    specialization: (level === 'PG' || level === 'PhD') && !v.specialization?.trim() ? 'Specialization is required for ' + level : '',
    institutionName: v.institutionName?.trim().length >= 3 ? '' : 'Enter your institution',
    state: v.state ? '' : 'Choose the state of the institution',
    years: !/^\d+$/.test(v.years) ? 'Enter years of experience, or 0' : years > 50 ? 'Experience must be 50 years or less'
      : graduated && years > Math.max(0, year - graduated) ? `At most ${Math.max(0, year - graduated)} since graduation.` : '',
    employer: years > 0 && !v.employer?.trim() ? 'Employer is required when you have experience' : '',
    startDate: !v.startDate ? (years > 0 ? 'Start date is required when you have experience' : '')
      : v.startDate > today() ? 'Cannot be in the future.' : graduated && Number(v.startDate.slice(0, 4)) < graduated ? 'Cannot be before your graduation year.' : ''
  })
}

export function certificationProblems(list) {
  const problems = {}
  if (!list.some(c => c.type === 'CCA')) problems.certifications = 'The Certified Crop Advisor (CCA) certification is required.'
  list.forEach((c, i) => Object.assign(problems, only({
    [`certifications.${i}.issuer`]: c.issuer.trim().length >= 2 ? '' : 'Enter the issuing authority',
    [`certifications.${i}.issueDate`]: !c.issueDate ? 'Enter the issue date' : c.issueDate > today() ? 'Issue date cannot be in the future.' : '',
    [`certifications.${i}.expiryDate`]: !c.expiryDate ? '' : c.expiryDate <= c.issueDate ? 'Expiry must be after the issue date.'
      : c.expiryDate < today() ? 'This certification has expired.' : ''
  })))
  return problems
}
