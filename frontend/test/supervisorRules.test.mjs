import {test} from 'node:test'
import assert from 'node:assert/strict'
import {cleanId, idProblem, qualificationProblems, verhoeffValid} from '../src/features/supervisor/rules.js'

test('Aadhaar input keeps digits only, at most twelve, and checks them', () => {
  assert.equal(cleanId('AADHAAR', '2345 6789-0124').value, '234567890124')
  assert.equal(cleanId('AADHAAR', '2345ab').value, '2345')
  assert.match(cleanId('AADHAAR', '2345ab').note, /digits/)
  assert.equal(cleanId('AADHAAR', '2345678901249999').value.length, 12)
  assert.match(cleanId('AADHAAR', '2345678901249999').note, /first 12/)
  assert.match(idProblem('AADHAAR', '1'), /0 or 1/)
  assert.match(idProblem('AADHAAR', '23456'), /12 digits/)
  assert.match(idProblem('AADHAAR', '234567890123'), /not a valid/)
  assert.equal(idProblem('AADHAAR', '234567890124'), '')
  assert.equal(verhoeffValid('2363'), true)
})

test('other IDs and qualification fields follow their formats', () => {
  assert.equal(idProblem('PAN', cleanId('PAN', 'abcde1234f').value), '')
  assert.ok(idProblem('PAN', 'ABCD12345F'))
  const found = qualificationProblems({dob: '2015-01-01', degreeLevel: 'PG', graduationYear: '12', program: '', specialization: '', institutionName: '', state: '', years: '3', employer: '', startDate: ''})
  for (const field of ['dob', 'graduationYear', 'program', 'specialization', 'institutionName', 'state', 'employer', 'startDate']) assert.ok(found[field], field)
})
