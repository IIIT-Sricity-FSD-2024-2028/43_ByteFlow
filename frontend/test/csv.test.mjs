// Exported CSV: numbers stay numeric (negatives included), text cannot run as a formula, quotes and commas survive.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {csvCell} from '../src/utils/csv.js'

test('numbers stay numeric, negatives included', () => {
  assert.equal(csvCell(-1666.67), '"-1666.67"')
  assert.equal(csvCell(0), '"0"')
  assert.equal(csvCell(1187.2), '"1187.2"')
})

test('text is quoted, quotes doubled, formulas neutralised, empty values blank', () => {
  assert.equal(csvCell('Suresh, "Verify"'), '"Suresh, ""Verify"""')
  assert.equal(csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"')
  assert.equal(csvCell('-Ravi'), '"\'-Ravi"')
  assert.equal(csvCell(null), '""')
  assert.equal(csvCell(undefined), '""')
})
