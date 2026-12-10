// The wage rule on its own: the cap on task hours across payments.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'

const {calculateWage} = createRequire(import.meta.url)('../dist/farm-ops/wage-math')
const days = [{id: 1, date: '2026-01-01', hours: 8, dailyWage: 600}, {id: 2, date: '2026-01-02', hours: 8, dailyWage: 600}]
const task = (id, hours, tip = 0) => ({id, title: 'T', date: '2026-01-02', hours, dailyWage: 600, tip})

test('90% for attendance, 10% for task hours up to attendance, plus tips', () => {
  assert.equal(calculateWage(days, [task(1, 8, 20)]).total, 1080 + 60 + 20)
  assert.equal(calculateWage(days, []).total, 1080)
  const capped = calculateWage(days, [task(1, 12), task(2, 12)])
  assert.deepEqual([capped.incentiveHours, capped.taskAmount], [16, 120])
})

test('hours paid earlier cannot earn the incentive twice', () => {
  assert.equal(calculateWage([], [task(2, 6)], {attendedHours: 16, incentiveHours: 12}).incentiveHours, 4)
  assert.equal(calculateWage([], [task(2, 6)], {attendedHours: 0, incentiveHours: 0}).total, 0)
})

const rule = {state: 'X', effectiveFrom: '2026-01-01', minimumDailyWage: 700, dailyHours: 8, weeklyHours: 12, overtimeMultiplier: 2, source: 'test rule'}

test('a recorded rule tops up to the minimum and separates overtime', () => {
  const one = calculateWage([{id: 1, date: '2026-01-05', hours: 10, dailyWage: 600}], [], undefined, [{...rule, weeklyHours: null}])
  assert.deepEqual([one.regularHours, one.overtimeHours], [8, 2])
  assert.deepEqual([one.attendanceAmount, one.minimumTopUp, one.overtimeAmount, one.total], [540, 160, 350, 1050])
  // Hours already paid this week count towards the weekly limit.
  const week = calculateWage([{id: 2, date: '2026-01-06', hours: 8, dailyWage: 800}], [], undefined, [rule], [{id: 1, date: '2026-01-05', hours: 8}])
  assert.deepEqual([week.regularHours, week.overtimeHours], [4, 4])
})

test('without a rule nothing is invented, and the gap is flagged', () => {
  const plain = calculateWage([{id: 1, date: '2026-01-05', hours: 10, dailyWage: 600}], [])
  assert.deepEqual([plain.regularHours, plain.overtimeHours, plain.minimumTopUp, plain.total], [8, 2, 0, 675])
  assert.equal(plain.flags.length, 2)
})
