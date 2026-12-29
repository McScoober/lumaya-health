import test from 'node:test'
import assert from 'node:assert/strict'
import { buildPeriodForecast, forecastCycleKey, isInForecastRange } from './periodForecast.js'
import { addDays, dateKeyLocal, diffDays } from './cyclePredictor.js'
import { recordedCycleHistory } from './cycleHistory.js'
import { backtestPeriodForecast } from './periodForecast.backtest.js'

function logsFromStarts(starts, lengths = []) {
  const logs = {}
  starts.forEach((start, index) => {
    const length = lengths[index] || 1
    for (let day = 0; day < length; day++) {
      const date = new Date(`${start}T00:00:00`)
      date.setDate(date.getDate() + day)
      logs[date.toISOString().slice(0, 10)] = { period: true }
    }
    const endMarker = new Date(`${start}T00:00:00`)
    endMarker.setDate(endMarker.getDate() + length)
    logs[endMarker.toISOString().slice(0, 10)] = { period: false, status: 'not_period' }
  })
  return logs
}

test('waits for three observed starts, then gives a range from logged intervals', () => {
  const tooLittle = buildPeriodForecast({ periodLogs: logsFromStarts(['2026-01-01', '2026-02-01']) })
  assert.equal(tooLittle.eligible, false)

  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-08']),
    today: new Date('2026-03-20T12:00:00'),
  })
  assert.equal(forecast.eligible, true)
  assert.equal(forecast.cycleLength, 35)
  assert.ok(forecast.earliestStart < forecast.expectedStart)
  assert.ok(forecast.latestStart > forecast.expectedStart)
  assert.equal(forecast.status, 'upcoming')
})

test('flags a long gap for history review without inventing a start', () => {
  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-01-31', '2026-03-02', '2026-05-11']),
    today: new Date('2026-05-12T12:00:00'),
  })
  assert.deepEqual(forecast.possibleMissedLog && {
    from: forecast.possibleMissedLog.from,
    to: forecast.possibleMissedLog.to,
    days: forecast.possibleMissedLog.days,
  }, { from: '2026-03-02', to: '2026-05-11', days: 70 })
  assert.equal(forecast.possibleMissedLog.suggestedStart.toISOString().slice(0, 10), '2026-04-01')
  assert.equal(forecast.intervalCount, 2)
})

test('does not make a natural-cycle forecast for birth-control users', () => {
  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-04']),
    onBirthControl: true,
  })
  assert.equal(forecast.eligible, false)
  assert.equal(forecast.reason, 'birth-control-schedule')
  assert.equal(forecast.earliestStart, null)
})

test('keeps late forecasts anchored instead of rolling forward', () => {
  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-04']),
    today: new Date('2026-05-01T12:00:00'),
  })
  assert.equal(forecast.status, 'later-than-range')
  assert.equal(forecast.expectedStart.toISOString().slice(0, 10), '2026-04-04')
})

test('withholds a calendar range when recent dates vary too much to be useful', () => {
  const starts = ['2026-01-01']
  for (const interval of [28, 42, 28, 42, 28, 42]) {
    const next = new Date(`${starts.at(-1)}T00:00:00`)
    next.setDate(next.getDate() + interval)
    starts.push(next.toISOString().slice(0, 10))
  }
  const forecast = buildPeriodForecast({ additionalStartDates: starts })
  assert.equal(forecast.eligible, true)
  assert.equal(forecast.displayable, false)
  assert.equal(forecast.status, 'too-variable')
  assert.equal(isInForecastRange(forecast, forecast.expectedStart), false)
})

test('range matching is limited to the estimated start window', () => {
  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-04']),
    today: new Date('2026-03-20T12:00:00'),
  })
  assert.equal(isInForecastRange(forecast, forecast.earliestStart), true)
  assert.equal(isInForecastRange(forecast, forecast.latestStart), true)
  assert.equal(isInForecastRange(forecast, forecast.expectedStart.setDate(forecast.expectedStart.getDate() + forecast.radiusDays + 1)), false)
})

test('uses a personal logged period length when consecutive days are available', () => {
  const forecast = buildPeriodForecast({
    periodLogs: logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-04'], [4, 6, 5]),
  })
  assert.equal(forecast.periodLength, 5)
  assert.equal(forecast.completedPeriodCount, 3)
})

test('does not treat an unended period as a completed duration sample', () => {
  const logs = logsFromStarts(['2026-01-01', '2026-02-01', '2026-03-04'], [4, 6, 5])
  delete logs['2026-03-09']
  const forecast = buildPeriodForecast({ periodLogs: logs })
  assert.equal(forecast.completedPeriodCount, 2)
  assert.equal(forecast.periodLength, null)
})

test('backtest evaluates only after enough prior starts and reports baseline metrics', () => {
  const result = backtestPeriodForecast([[
    '2026-01-01', '2026-02-01', '2026-03-04', '2026-04-04', '2026-05-08',
  ]])
  assert.equal(result.samples, 2)
  assert.equal(result.methods.forecast.count, 2)
  assert.equal(typeof result.forecastRangeCoverage, 'number')
  assert.equal(typeof result.averageRangeWidthDays, 'number')
})

const december = new Date('2026-12-22T12:00:00')
function plan(lengths, options = {}) {
  const starts = ['2026-12-17']
  for (const length of lengths) {
    starts.unshift(dateKeyLocal(addDays(new Date(starts[0] + 'T12:00:00'), -length)))
  }
  return buildPeriodForecast({ additionalStartDates: starts, today: december, ...options })
}

test('one real start and an optional usual length give one planning window only', () => {
  const initial = plan([], { usualCycleLength: 29 })
  assert.equal(initial.planningMode, 'initial')
  assert.equal(initial.intervalCount, 0)
  assert.equal(initial.calendarWindows.length, 1)
  const [window] = initial.calendarWindows
  assert.equal(dateKeyLocal(window.earliestStart), '2027-01-12')
  assert.equal(dateKeyLocal(window.latestStart), '2027-01-18')
  assert.equal(isInForecastRange(initial, window.earliestStart), false)
  assert.equal(initial.cycleLength, null)
  assert.equal(plan([30], { usualCycleLength: 29 }).planningMode, 'initial')
  const learned = plan([30, 30], { usualCycleLength: 22 })
  assert.equal(learned.planningMode, 'limited')
  assert.equal(learned.cycleLength, 30)
  assert.equal(dateKeyLocal(learned.calendarWindows[0].earliestStart), '2027-01-15')
})

test('nothing is assumed without a start and a supported length, or after a range passes', () => {
  assert.equal(buildPeriodForecast({ usualCycleLength: 29 }).planningMode, 'no-start')
  for (const usualCycleLength of [null, 0, 20, 46, 28.5, '31', NaN]) {
    assert.equal(plan([], { usualCycleLength }).planningMode, 'needs-length')
    assert.deepEqual(plan([], { usualCycleLength }).calendarWindows, [])
  }
  for (const lengths of [[], [30, 30, 30]]) {
    const off = plan(lengths, { usualCycleLength: 28, onBirthControl: true })
    assert.equal(off.planningMode, 'off')
    assert.deepEqual(off.calendarWindows, [])
    const past = plan(lengths, { usualCycleLength: 28, today: new Date('2027-02-01T12:00:00') })
    assert.equal(past.planningMode, 'past')
    assert.deepEqual(past.calendarWindows, [])
  }
})

test('the horizon covers six calendar months for long and short cycles, even across daylight saving', () => {
  for (const days of [21, 27, 31, 45]) {
    const forecast = plan([days, days, days])
    assert.equal(forecast.planningMode, 'extended')
    const last = new Date('2026-12-17T00:00:00')
    const through = new Date('2027-06-30T00:00:00')
    assert.equal(forecast.calendarWindows.length, Math.floor(diffDays(through, last) / days))
    for (const item of forecast.calendarWindows) {
      assert.equal(diffDays(item.latestStart, item.earliestStart) + 1, 2 * Math.min(6, item.number) + 1)
      assert.equal(diffDays(item.earliestStart, last) + Math.min(6, item.number), item.number * days)
    }
  }
})

test('moderate variation widens the range and limits planning, unsupported variation leaves no marks', () => {
  const variable = plan([32, 26, 29, 31])
  assert.equal(variable.planningMode, 'variable')
  assert.equal(variable.calendarWindows.length, 2)
  const [first, second] = variable.calendarWindows
  assert.ok(diffDays(first.latestStart, first.earliestStart) >= 6)
  assert.ok(diffDays(second.latestStart, second.earliestStart) > diffDays(first.latestStart, first.earliestStart))
  assert.equal(isInForecastRange(variable, second.earliestStart), false)
  for (const lengths of [[42, 28, 42, 28, 42, 28], [11, 6, 11, 17, 28, 28]]) {
    const uncertain = plan(lengths, { usualCycleLength: 30 })
    assert.equal(uncertain.planningMode, 'uncertain')
    assert.deepEqual(uncertain.calendarWindows, [])
  }
})

test('exclusions remove exactly one interval from estimates without removing a start or any history', () => {
  const starts = ['2026-09-07', '2026-10-07', '2026-11-06', '2026-12-06', '2026-12-17']
  const periodLogs = logsFromStarts(starts, [4, 4, 4, 6, 4])
  const before = structuredClone(periodLogs)
  const history = () => recordedCycleHistory(periodLogs, [], '2026-12-22')
  const recorded = history()
  const predict = excludedForecastCycles => buildPeriodForecast({ today: december, periodLogs, excludedForecastCycles })
  const original = predict([])
  const excluded = predict([forecastCycleKey(recorded.intervals.at(-1))])
  assert.equal(original.planningMode, 'limited')
  assert.equal(excluded.planningMode, 'extended')
  assert.equal(excluded.lastStart, starts.at(-1))
  assert.equal(excluded.cycleLength, 30)
  assert.equal(excluded.intervalCount, 3)
  assert.equal(excluded.excludedCount, 1)
  assert.equal(excluded.completedPeriodCount, original.completedPeriodCount - 1)
  assert.equal(predict([forecastCycleKey(recorded.intervals[1])]).intervalCount, 3)
  assert.equal(predict(recorded.intervals.map(forecastCycleKey)).planningMode, 'needs-length')
  assert.deepEqual(predict(['2026-12-05/2026-12-17']), original)
  assert.deepEqual(predict([]), original)
  assert.deepEqual(history(), recorded)
  assert.deepEqual(periodLogs, before)
})
