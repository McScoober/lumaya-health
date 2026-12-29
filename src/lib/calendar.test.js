import test from 'node:test'
import assert from 'node:assert/strict'
import { calendarCell, calendarDate, calendarMonthBounds, dayInMonth, monthSelection, monthStart, selectedPosition, swipeDirection } from './calendar.js'
import { cycleRingLayout } from './cycleRing.js'
import { recordedCycleHistory } from '../engine/cycleHistory.js'

const today = '2026-01-23'
const state = {
  periodLogs: {
    '2025-12-21': { period: true }, '2026-01-21': { period: true, flow: 'light' },
    '2026-01-22': { period: false, status: 'possible' },
  },
  dailyLogs: { '2026-01-21': { mood: 'Good' } },
}
const history = recordedCycleHistory(state.periodLogs, [], today)
const current = { ...history.current, length: 30, bands: [{ phase: 'menstrual', firstDay: 1, days: 4 }] }
const cell = (key, forecast = {}) => calendarCell(key, today, state, forecast)
const position = key => selectedPosition(cell(key), history, current)

test('the ring uses each historical interval and switches on the next recorded start', () => {
  assert.equal(position('2025-12-20').day, null)
  assert.equal(position('2025-12-21').day, 1)
  assert.equal(position('2026-01-20').day, 31)
  assert.equal(position('2026-01-20').length, 31)
  assert.equal(position('2026-01-20').phase, null)
  assert.equal(position('2026-01-21').day, 1)
  assert.equal(position(today), current)
  const closed = selectedPosition(cell('2025-12-22'), history, { ...current, length: null, reason: 'past-length' })
  assert.equal(cycleRingLayout(closed).marker.pastScale, false)
})

test('confirmed flow, a saved entry and an unconfirmed day stay distinct', () => {
  const saved = cell('2026-01-21')
  assert.ok(saved.recorded && saved.logged && saved.flow === 'light')
  const possible = cell('2026-01-22')
  assert.ok(possible.possible && !possible.recorded && !possible.logged)
  assert.equal(position('2026-01-22').phase, null)
})

test('the calendar never projects a new cycle from an estimated window or an unavailable model', () => {
  assert.equal(position('2026-01-24').phase, 'menstrual')
  assert.equal(position('2026-01-24').day, 4)
  const window = { number: 1, earliestStart: monthStart(calendarDate('2026-02-01')), latestStart: calendarDate('2026-02-21') }
  const predicted = cell('2026-02-18', { calendarWindows: [window] })
  assert.ok(predicted.predicted && predicted.future && !predicted.recorded)
  assert.equal(selectedPosition(predicted, history, current).day, null)
  assert.equal(position('2026-02-23').day, null)
  assert.equal(selectedPosition(cell('2026-01-24'), history, { ...current, length: null, bands: [] }).day, null)
})

test('month jumps clamp the day across leap years and December', () => {
  assert.equal(dayInMonth('2024-01-31', new Date(2024, 1, 1)), '2024-02-29')
  assert.equal(dayInMonth('2026-01-31', new Date(2026, 1, 1)), '2026-02-28')
  assert.equal(dayInMonth('2026-12-17', monthStart(calendarDate('2026-12-17'), 1)), '2027-01-17')
})

test('browsing continues past January without forecasts while period editing stops at the current month', () => {
  const now = '2026-12-22'
  const currentMonth = monthStart(calendarDate(now))
  const browse = calendarMonthBounds(currentMonth, false)
  const edit = calendarMonthBounds(currentMonth, true)
  const forecast = { calendarWindows: [] }
  let key = now
  for (const offset of [1, 2, 3, 14]) {
    const target = monthStart(currentMonth, offset)
    assert.ok(target <= browse.latest && target > edit.latest)
    key = monthSelection(key, target, now, forecast)
    const day = calendarCell(key, now, state, forecast)
    assert.deepEqual(monthStart(day.date), target)
    assert.ok(day.future && !day.predicted && !day.recorded)
  }
  assert.equal(key, '2028-02-22')
  assert.deepEqual(edit.latest, currentMonth)
})

test('swipes change months without treating taps or vertical scrolls as horizontal gestures', () => {
  assert.equal(swipeDirection(-74, 3), 1)
  assert.equal(swipeDirection(61, 9), -1)
  assert.equal(swipeDirection(12, 3), 0)
  assert.equal(swipeDirection(60, 78), 0)
})
