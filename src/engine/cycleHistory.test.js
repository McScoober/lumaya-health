import test from 'node:test'
import assert from 'node:assert/strict'
import { cycleEntries, recordedCycleHistory } from './cycleHistory.js'

const marked = { period: true, status: 'confirmed' }
const today = '2026-12-17'

test('empty history and one start have no completed interval or invented dates', () => {
  assert.deepEqual(recordedCycleHistory({}, [], today), { intervals: [], current: null })
  const single = recordedCycleHistory({
    '2026-12-14': marked,
    '2026-12-15': marked,
    '2026-12-16': { period: false, status: 'possible' },
    '2026-12-18': marked,
  }, [], today)
  assert.deepEqual(single, { current: { start: '2026-12-14', day: 4 }, intervals: [] })
})

test('intervals use distinct starts across month, year and daylight saving boundaries', () => {
  const logs = Object.fromEntries(['2025-12-31', '2026-01-01', '2026-01-30', '2026-02-28', '2026-03-31'].map(key => [key, marked]))
  const history = recordedCycleHistory(logs, [], '2026-04-02')
  assert.deepEqual(history.intervals.map(row => row.days), [30, 29, 31])
  assert.equal(history.current.day, 3)
})

test('account summaries fill older history without duplicating or restoring corrected starts', () => {
  const summaries = ['2024-01-03', '2024-02-01', '2024-03-01', '2024-04-02', '2026-13-45'].map(start_date => ({ start_date }))
  const logs = {
    '2024-02-01': marked,
    '2024-03-01': { period: false, status: 'not_period' },
    '2024-03-02': marked,
    '2024-04-01': marked,
    '2024-04-02': marked,
  }
  assert.deepEqual(recordedCycleHistory(logs, summaries, today).intervals.map(row => row.days), [29, 30, 30])
})

test('reviews count confirmed days, exclude the next start and keep missing check-ins unknown', () => {
  const periodLogs = { '2026-11-02': marked, '2026-11-03': { status: 'possible', period: false }, '2026-12-04': marked }
  const dailyLogs = { '2026-11-01': { vibe: 4 }, '2026-11-02': { pain: 0 }, '2026-11-03': {},
    '2026-12-02': { checkinCompleted: true }, '2026-12-04': { mood: 'Low' } }
  const { intervals } = recordedCycleHistory(periodLogs, [], today)
  assert.deepEqual(cycleEntries(intervals[0], periodLogs, dailyLogs),
    { bleeding: ['2026-11-02'], checkins: ['2026-11-02', '2026-12-02'] })
})

test('partial check-ins stay visible and a possible day never becomes a start from an older summary', () => {
  const periods = { '2026-12-01': marked, '2026-12-03': { status: 'possible' }, '2026-12-15': marked }
  const { intervals } = recordedCycleHistory(periods, [{ start_date: '2026-12-03' }], today)
  assert.deepEqual(intervals.map(row => row.days), [14])
  const logs = { '2026-12-02': { periodPromptAnswered: true }, '2026-12-04': { rested: 'Rested' }, '2026-12-05': { energy: 3 } }
  assert.deepEqual(cycleEntries(intervals[0], periods, logs).checkins, ['2026-12-04', '2026-12-05'])
})
