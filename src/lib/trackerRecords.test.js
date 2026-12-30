import test from 'node:test'
import assert from 'node:assert/strict'
import { clearLegacyHealthStorage, diffRecords, recordedPeriodLogs, trackerRecords } from './trackerRecords.js'
import { fullCycleCount } from '../engine/cyclePredictor.js'

test('only edited days are sent; explicit zero and absent pain remain distinct', () => {
  const before = trackerRecords({ dailyLogs: { '2026-09-01': { mood: 'Okay' }, '2026-09-02': { pain: 7 } } })
  const after = trackerRecords({ dailyLogs: { '2026-09-01': { mood: 'Okay', pain: 0 }, '2026-09-02': { pain: 7 } } })
  assert.deepEqual(diffRecords(before, after), { dailyLogs: { '2026-09-01': { mood: 'Okay', pain: 0 } } })
})
test('estimates and computed flags never enter the save payload', () => {
  const record = trackerRecords({ result: { level: 'Clear' }, periodLogs: {
    '2026-09-01': { period: true },
    '2026-09-02': { period: false, status: 'possible', estimatedFrom: '2026-09-01' },
  } })
  assert.equal(record.result, undefined)
  assert.deepEqual(Object.keys(record.periodLogs), ['2026-09-01'])
})
test('history, downloads and sync keep explicit period answers and omit tentative dates', () => {
  const logs = {
    '2026-09-01': { period: true, status: 'confirmed', flow: 'medium' },
    '2026-09-02': { period: false, periodStart: false, status: 'possible', source: 'estimated', estimatedFrom: '2026-09-01' },
    '2026-09-03': { period: false, status: 'not_period', estimatedFrom: '2026-09-01' },
    '2026-09-04': { period: false },
  }
  const records = recordedPeriodLogs(logs)
  assert.deepEqual(records, {
    '2026-09-01': { period: true, status: 'confirmed', flow: 'medium' },
    '2026-09-03': { period: false, status: 'not_period' },
    '2026-09-04': { period: false },
  })
  assert.equal(logs['2026-09-03'].estimatedFrom, '2026-09-01')
  assert.deepEqual(diffRecords(trackerRecords({ periodLogs: records }), trackerRecords({ periodLogs: logs })), {})
})
test('removed observations are explicit deletes', () => {
  const before = trackerRecords({ dailyLogs: { '2026-09-01': { pain: 7 } } })
  assert.deepEqual(diffRecords(before, trackerRecords({})), { dailyLogs: { '2026-09-01': null } })
})
test('contiguous period days count as one start and edits recalculate starts', () => {
  const logs = Object.fromEntries(['2026-06-01','2026-07-01','2026-08-01','2026-09-01'].map((date) => [date, { period: true, periodStart: true }]))
  assert.equal(fullCycleCount(logs), 3)
  logs['2026-09-02'] = { period: true }
  assert.equal(fullCycleCount(logs), 3)
  logs['2026-07-01'].period = false
  assert.equal(fullCycleCount(logs), 2)
})
test('cleanup removes only Maisie health/identity, not unrelated browser data', () => {
  const storage = { 'maisie.identity': 'test', 'maisie.health.x': 'test', unrelated: 'keep' }
  Object.defineProperty(storage, 'removeItem', { value(key) { delete this[key] } })
  clearLegacyHealthStorage(storage)
  assert.deepEqual(storage, { unrelated: 'keep' })
})
test('account preferences include reminder time and bounded tip history', () => {
  const record = trackerRecords({ notifyPrefs: { reminderTime: '20:15' }, tipHistory: { 'sleep-reset-01': '2026-10-22' } })
  assert.equal(record.settings.preferences.version, 3)
  assert.equal(record.settings.preferences.notifications.reminderTime, '20:15')
  assert.equal(record.settings.preferences.tracking.reminderTime, '20:15')
  assert.equal(record.settings.preferences.tipHistory['sleep-reset-01'], '2026-10-22')
})
