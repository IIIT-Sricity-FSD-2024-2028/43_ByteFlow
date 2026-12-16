import {test} from 'node:test'
import assert from 'node:assert/strict'
import {escalationQueue, issueActions} from '../src/features/work/rules.js'

const staff = {id: 90, role: 'OperationsAdmin'}
const farmer = {id: 10, role: 'Farmer'}
const base = {id: 1, reporterId: 20, reporterRole: 'Worker', reporterName: 'Worker', status: 'open', escalation: null, reopenCount: 0, unsupervised: false}
const names = (actions) => actions.map((a) => a[0])

test('staff see start and resolve only on escalated or no-supervisor issues', () => {
  assert.deepEqual(names(issueActions(base, staff)), [])
  assert.deepEqual(names(issueActions({...base, unsupervised: true}, staff)), ['start', 'resolve'])
  assert.deepEqual(names(issueActions({...base, unsupervised: true, status: 'in_progress'}, staff)), ['resolve'])
  assert.deepEqual(names(issueActions({...base, escalation: 'acknowledged', status: 'escalated'}, staff)), ['resolve'])
})

test('the farmer reporter confirms a resolved issue on a farm with no supervisor', () => {
  const issue = {...base, reporterId: 10, reporterRole: 'Farmer', unsupervised: true, status: 'resolved'}
  assert.deepEqual(names(issueActions(issue, farmer)), ['close', 'reopen'])
})

test('a supervised farm keeps the farmer and supervisor as handlers', () => {
  assert.deepEqual(names(issueActions(base, farmer)), ['start', 'resolve'])
})

test('the escalations queue lists escalations and not-closed issues with no supervisor, and nothing else', () => {
  const issues = [
    {id: 1, escalation: 'open', status: 'escalated', unsupervised: false},
    {id: 2, escalation: null, status: 'open', unsupervised: true},
    {id: 3, escalation: null, status: 'closed', unsupervised: true},
    {id: 4, escalation: null, status: 'open', unsupervised: false},
  ]
  assert.deepEqual(escalationQueue(issues).map((i) => i.id), [1, 2])
})
