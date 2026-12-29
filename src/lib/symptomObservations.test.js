import test from 'node:test'
import assert from 'node:assert/strict'
import { symptomObservations } from './symptomObservations.js'

const today = '2026-01-04'
const cards = (dailyLogs, periodLogs = {}, range = '30') =>
  symptomObservations({ dailyLogs, periodLogs }, range, today)

test('rolling ranges include today and their first local day, with no future or invalid entries', () => {
  const logs = Object.fromEntries([
    '2025-10-06', '2025-10-07', '2025-12-05', '2025-12-06', '2025-12-32', today, '2026-01-05',
  ].map(date => [date, { symptoms: ['Cramps'] }]))
  assert.deepEqual(cards(logs), [{ name: 'Cramps', dates: [today, '2025-12-06'] }])
  assert.deepEqual(cards(logs, {}, '90')[0].dates, [today, '2025-12-06', '2025-12-05', '2025-10-07'])
  assert.equal(cards(logs, {}, 'all')[0].dates.length, 5)
})

test('uses a single matching day for overlapping answers and never reads private notes as symptoms', () => {
  const observations = cards({
    [today]: { symptoms: ['Cramps', 'cramps', 'Fatigue', 'Skin breakout'], pain: 5, energy: 1, skinBreakout: true },
    '2026-01-03': { symptoms: ['Cramps'], pain: 4 },
    '2026-01-02': { note: 'Cramps', symptoms: ['Other text'], energy: 0 },
  })
  assert.deepEqual(observations, [
    { name: 'Cramps', dates: [today, '2026-01-03'] },
    { name: 'Low energy or fatigue', dates: [today] },
    { name: 'Skin breakout', dates: [today] },
  ])
})

test('counts only explicit heavy flow on confirmed days, including period-only records', () => {
  const daily = { period: true, flow: 'Heavy' }
  const observations = cards({
    [today]: daily, '2026-01-02': daily, '2026-01-01': daily, '2025-12-31': daily,
  }, {
    [today]: { period: true, flow: 'heavy' },
    '2026-01-03': { period: true, flow: 'heavy', status: 'continued' },
    '2026-01-02': { period: true, status: 'possible' },
    '2026-01-01': { period: false, status: 'not_period' },
    '2025-12-31': { period: true, flow: 'light' },
  })
  assert.deepEqual(observations, [{ name: 'Heavy flow', dates: [today, '2026-01-03'] }])
})

test('distinguishes no data, neutral check-ins, and positive ratings without inferring cramps', () => {
  assert.deepEqual(cards({}), [])
  assert.deepEqual(cards({ [today]: { pain: 0, energy: 4, symptoms: [] } }), [{ name: 'Check-ins', dates: [today] }])
  assert.deepEqual(cards({ [today]: { pain: 5 }, '2026-01-03': { energy: 2 } }), [
    { name: 'Pain', dates: [today] },
    { name: 'Low energy or fatigue', dates: ['2026-01-03'] },
  ])
})
