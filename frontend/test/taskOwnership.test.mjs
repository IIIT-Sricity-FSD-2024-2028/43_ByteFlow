import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {ownAssignment} from '../src/features/work/rules.js'

const A = {id: 31}
const B = {id: 32}
const shared = (order) => ({id: 5, workers: order})
const awaitingA = {id: 31, name: 'Worker A', response: 'awaiting'}
const acceptedB = {id: 32, name: 'Worker B', response: 'accepted'}

test('each worker on a shared task gets their own assignment, whichever order they were assigned in', () => {
  for (const task of [shared([awaitingA, acceptedB]), shared([acceptedB, awaitingA])]) {
    assert.equal(ownAssignment(task, A.id).response, 'awaiting')
    assert.equal(ownAssignment(task, B.id).response, 'accepted')
  }
})

test('someone who is not assigned to the task gets nothing', () => {
  assert.equal(ownAssignment(shared([awaitingA, acceptedB]), 99), null)
})

test('the schedule row must not read the last assignee', () => {
  const source = readFileSync(new URL('../src/features/work/worker.jsx', import.meta.url), 'utf8')
  assert.equal(source.includes('workers.at(-1)'), false, 'TaskRow takes the last assignee instead of the signed-in worker')
})
