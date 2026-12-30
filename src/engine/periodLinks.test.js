import test from 'node:test'
import assert from 'node:assert/strict'
import { periodLinkForDate, suggestedPeriodLink, applyPeriodLinks } from './periodLinks.js'
import { periodGroups, observedPeriodForDate, dateKeyLocal } from './cyclePredictor.js'
import { recordedCycleHistory } from './cycleHistory.js'
import { buildPeriodForecast, isInForecastRange } from './periodForecast.js'
import { calendarCell, monthSelection, selectedPosition } from '../lib/calendar.js'
import { trackerRecords } from '../lib/trackerRecords.js'

const day = { period: true, status: 'confirmed' }
const starts = ['2026-09-09', '2026-10-09', '2026-11-08', '2026-12-08']
const logs = Object.fromEntries(starts.map(key => [key, day]))
const today = new Date('2026-12-18T12:00:00')
const forecastFor = (dates, options) => buildPeriodForecast({ today, additionalStartDates: dates, ...options })

test('only a suggested day separated from its logged start needs a continuation choice', () => {
  const maybe = { status: 'possible', period: false, estimatedFrom: '2026-12-08' }
  const pending = { ...logs, '2026-12-09': maybe, '2026-12-10': maybe }
  assert.equal(suggestedPeriodLink(pending, '2026-12-09'), null)
  assert.equal(suggestedPeriodLink(pending, '2026-12-11'), null)
  assert.equal(suggestedPeriodLink({ '2026-12-10': maybe }, '2026-12-10'), null)
  assert.deepEqual(suggestedPeriodLink(pending, '2026-12-10'), { previous: '2026-12-08', linked: true })
  const selected = { ...pending, '2026-12-10': day }
  const linked = applyPeriodLinks(pending, selected, { '2026-12-10': 'same' })
  assert.deepEqual(periodGroups(linked).at(-1), ['2026-12-08', '2026-12-10'])
  assert.equal(linked['2026-12-09'].period, false)
  assert.deepEqual(periodGroups(applyPeriodLinks(pending, selected, { '2026-12-10': 'new' })).at(-1), ['2026-12-10'])
})

test('six months of planning cross December, widen, and never become a logged start or a reminder range', () => {
  const forecast = forecastFor(starts)
  assert.deepEqual(forecast.calendarWindows.map(w => [w.number, dateKeyLocal(w.earliestStart), dateKeyLocal(w.latestStart)]), [
    [1, '2027-01-06', '2027-01-08'], [2, '2027-02-04', '2027-02-08'], [3, '2027-03-05', '2027-03-11'],
    [4, '2027-04-03', '2027-04-11'], [5, '2027-05-02', '2027-05-12'], [6, '2027-05-31', '2027-06-12'],
  ])
  const history = recordedCycleHistory(logs, [], '2026-12-18')
  for (const window of forecast.calendarWindows) {
    for (const date of [window.earliestStart, window.latestStart]) {
      const cell = calendarCell(dateKeyLocal(date), '2026-12-18', { dailyLogs: {}, periodLogs: logs }, forecast)
      assert.equal(cell.estimateNumber, window.number)
      assert.equal(cell.recorded, false)
      assert.equal(selectedPosition(cell, history, history.current).day, null)
      assert.equal(isInForecastRange(forecast, date), window.number === 1)
    }
  }
  assert.equal(calendarCell('2027-07-06', '2026-12-18', { dailyLogs: {}, periodLogs: logs }, forecast).predicted, false)
})

test('future months open on the first visible estimate including windows spanning a year boundary', () => {
  const forecast = forecastFor(starts)
  const select = (year, month, f) => monthSelection('2026-12-18', new Date(year, month - 1, 1), '2026-12-18', f)
  assert.equal(select(2027, 2, forecast), '2027-02-04')
  assert.equal(select(2026, 11, forecast), '2026-11-18')
  const straddling = forecastFor(['2026-09-03', '2026-10-03', '2026-11-02', '2026-12-02'])
  assert.equal(select(2027, 1, straddling), '2027-01-01')
})

test('calendar limits for sparse, variable, short, overdue, missing and contraceptive histories', () => {
  assert.equal(forecastFor(starts.slice(-2)).calendarWindows.length, 0)
  assert.equal(forecastFor(starts.slice(-3)).calendarWindows.length, 1)
  assert.equal(forecastFor(starts, { onBirthControl: true }).calendarWindows.length, 0)
  assert.equal(forecastFor(starts, { today: new Date(2027, 0, 9) }).calendarWindows.length, 0)
  assert.equal(forecastFor(['2026-11-11','2026-11-22','2026-12-03','2026-12-14']).calendarWindows.length, 1)
  assert.equal(forecastFor(['2026-08-11','2026-10-10','2026-11-09','2026-12-09']).calendarWindows.length, 1)
  assert.ok(forecastFor(['2026-09-04','2026-10-02','2026-11-16','2026-11-27','2026-12-03','2026-12-14']).calendarWindows.length < 2)
})

test('only a saved start within 14 days of the previous recorded day offers a correction', () => {
  const saved = { ...logs, '2026-12-22': day, '2026-12-23': day }
  assert.equal(periodLinkForDate(logs, '2026-12-22'), null)
  assert.equal(periodLinkForDate(saved, '2026-12-23'), null)
  assert.equal(periodLinkForDate({ ...logs, '2026-12-23': day }, '2026-12-23'), null)
  assert.deepEqual(periodLinkForDate(saved, '2026-12-22'), { previous: '2026-12-08', linked: false })
  const backfilled = { ...logs, '2026-12-02': day, '2026-12-03': day }
  assert.deepEqual(periodLinkForDate(backfilled, '2026-12-08'), { previous: '2026-12-03', linked: false })
  assert.equal(periodLinkForDate(backfilled, '2026-12-02'), null)
})

test('a continuation keeps the original start, preserves explicit negatives, and leaves gaps unknown', () => {
  const edited = { ...logs, '2026-12-09': { period: false, status: 'not_period' }, '2026-12-18': { ...day, flow: 'light' } }
  const linked = applyPeriodLinks(logs, edited, { '2026-12-18': 'same' })
  assert.equal(linked['2026-12-09'].period, false)
  assert.equal(linked['2026-12-11'], undefined)
  assert.equal(linked['2026-12-18'].flow, 'light')
  assert.equal(trackerRecords({ periodLogs: linked }).periodLogs['2026-12-18'].status, 'continued')
  assert.deepEqual(recordedCycleHistory(linked, [{ start_date: '2026-12-18' }], '2026-12-18').current, { start: '2026-12-08', day: 11 })
  assert.deepEqual(observedPeriodForDate(linked, today), { startKey: '2026-12-08', dayOfPeriod: 11, loggedDays: 2 })
  const forecast = buildPeriodForecast({ periodLogs: linked, today })
  assert.equal(forecast.calendarWindows.length, 6)
  assert.equal(forecast.completedPeriodCount, 0)
  assert.deepEqual(periodLinkForDate(linked, '2026-12-18'), { previous: '2026-12-08', linked: true })
  const separate = applyPeriodLinks(linked, linked, { '2026-12-18': 'new' })
  assert.equal(periodGroups(separate).length, 5)
  assert.equal(buildPeriodForecast({ periodLogs: separate, today }).lastStart, '2026-12-18')
})

test('adding missed dates preserves an existing link without joining unrelated starts', () => {
  const saved = { '2026-12-01': day, '2026-12-08': { ...day, status: 'continued' }, '2026-12-14': day }
  const edited = { ...saved, '2026-12-04': day, '2026-12-06': day, '2026-12-11': day }
  const result = applyPeriodLinks(saved, edited)
  assert.deepEqual(periodGroups(result), [
    ['2026-12-01', '2026-12-04', '2026-12-06', '2026-12-08'], ['2026-12-11'], ['2026-12-14'],
  ])
  assert.equal(result['2026-12-05'], undefined)
  const corrected = applyPeriodLinks(saved, edited, { '2026-12-04': 'new' })
  assert.equal(corrected['2026-12-04'].status, 'confirmed')
  assert.equal(corrected['2026-12-08'].status, 'continued')
})

test('backfilling a continuation moves the link, removing its anchor makes it a separate period', () => {
  const original = { '2026-12-01': day, '2026-12-05': day, '2026-12-08': { ...day, status: 'continued' } }
  const changed = applyPeriodLinks(original, { ...original, '2026-12-07': day })
  assert.equal(changed['2026-12-07'].status, 'continued')
  assert.equal(changed['2026-12-08'].status, 'confirmed')
  const removed = applyPeriodLinks(changed, { ...changed, '2026-12-05': { period: false } })
  assert.equal(removed['2026-12-07'].status, 'confirmed')
  assert.deepEqual(periodGroups(removed), [['2026-12-01'], ['2026-12-07', '2026-12-08']])
})
