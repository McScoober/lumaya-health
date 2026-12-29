import test from 'node:test'
import assert from 'node:assert/strict'
import { addDays, buildCycleModel, dateKeyLocal } from './cyclePredictor.js'
import { recordedCycleHistory } from './cycleHistory.js'
import { buildPeriodForecast } from './periodForecast.js'
import { cyclePosition } from './cyclePosition.js'

const start = new Date('2026-03-06T12:00:00')
const key = (offset) => dateKeyLocal(addDays(start, offset))
const logged = { period: true, status: 'confirmed' }
const suggested = { period: false, status: 'possible' }
const ended = { period: false, status: 'not_period' }

function readings(day, { intervals = [30, 30, 30], edits = {}, onBirthControl = false, ready = true } = {}) {
  const logs = { [key(0)]: logged, [key(1)]: suggested }
  let offset = 0
  for (const length of intervals) {
    offset -= length
    logs[key(offset)] = logged
    logs[key(offset + 1)] = suggested
  }
  Object.assign(logs, edits)
  const today = key(day - 1)
  const { current } = recordedCycleHistory(logs, [], today)
  const forecast = buildPeriodForecast({ periodLogs: logs, today: addDays(start, day - 1), onBirthControl })
  const model = buildCycleModel({ lastStart: forecast.lastStart, cycleLength: forecast.cycleLength,
    periodLength: forecast.periodLength, predictionsReady: ready, onBirthControl })
  return cyclePosition(current, model, forecast, logs, today)
}

test('each day advances one slot, including across the daylight saving change', () => {
  for (let day = 1; day <= 30; day++) {
    const position = readings(day)
    assert.equal(position.day, day)
    assert.equal(position.fraction, (day - 0.5) / 30)
    assert.equal(position.bands.reduce((sum, band) => sum + band.days, 0), 30)
    const band = position.bands.find(item => item.phase === position.phase)
    assert.ok(day >= band.firstDay && day < band.firstDay + band.days)
  }
  assert.equal(readings(4).phase, 'menstrual')
  assert.equal(readings(9).phase, 'follicular')
  assert.equal(readings(17).phase, 'ovulation')
  assert.equal(readings(26).phase, 'luteal')
})

test('the same day has a different position and phase timing on a longer cycle', () => {
  const short = readings(15, { intervals: [28, 28, 28] })
  const long = readings(15, { intervals: [35, 35, 35] })
  assert.ok(short.fraction > long.fraction)
  assert.equal(short.phase, 'ovulation')
  assert.equal(long.phase, 'follicular')
})

test('suggestions stay unconfirmed, explicit ends shorten the band, longer recorded bleeding extends it', () => {
  assert.equal(readings(2).recordedToday, false)
  assert.equal(readings(2).bands[0].days, 5)
  assert.equal(readings(3, { edits: { [key(2)]: ended } }).phase, 'follicular')
  const edits = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [key(i), logged]))
  const long = readings(7, { edits })
  assert.equal(long.recordedToday, true)
  assert.equal(long.phase, 'menstrual')
  assert.equal(long.bands[0].days, 7)
})

test('no phase is inferred without stable history or when tracking a birth control schedule', () => {
  assert.equal(cyclePosition(null, {}, {}, {}, key(0)).day, null)
  for (const options of [{ intervals: [] }, { onBirthControl: true },
    { intervals: [28, 42, 28, 42, 28, 42] }, { intervals: [60, 60, 60] }]) {
    const position = readings(9, options)
    assert.equal(position.day, 9)
    assert.equal(position.fraction, null)
    assert.equal(position.phase, null)
    assert.deepEqual(position.bands, [])
  }
  const early = readings(9, { intervals: [30, 30], ready: false })
  assert.equal(early.length, 30)
  assert.equal(early.phase, null)
  assert.deepEqual(early.bands, [])
})

test('the count never wraps on an estimated start and follows edits to recorded starts', () => {
  assert.equal(readings(31).day, 31)
  assert.equal(readings(31).fraction, null)
  assert.equal(readings(34).reason, 'past-length')
  const next = readings(34, { edits: { [key(33)]: logged } })
  assert.equal(next.day, 1)
  assert.equal(next.recordedToday, true)
  assert.equal(readings(34, { edits: { [key(33)]: logged, [key(32)]: logged } }).day, 2)
})
