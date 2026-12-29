import test from 'node:test'
import assert from 'node:assert/strict'
import { bodyTopics, patternWindow } from './bodyPatterns.js'

const today = '2026-01-04'
const history = {
  current: { start: '2026-01-02' },
  intervals: [{ from: '2025-12-04', to: '2026-01-02', days: 29 }],
}
const last30 = patternWindow('30', today, history)
const last90 = patternWindow('90', today, history)
const profile = { trackingModules: { core: true, sleep: true, skinHair: true } }
const byId = (dailyLogs, periodLogs = {}, range = last30, prefs = profile) =>
  Object.fromEntries(bodyTopics({ dailyLogs, periodLogs, profile: prefs }, range).map(topic => [topic.id, topic]))

test('rolling windows include today, exclude tomorrow and include their first day exactly once', () => {
  assert.deepEqual(last30, { from: '2025-12-06', to: today, days: 30 })
  assert.deepEqual(last90, { from: '2025-10-07', to: today, days: 90 })
  const logs = Object.fromEntries(['2025-10-06', '2025-10-07', '2025-12-05', '2025-12-06', today, '2026-01-05']
    .map(key => [key, { energy: 2 }]))
  assert.deepEqual(byId(logs).energy.entries.map(row => row.key), [today, '2025-12-06'])
  assert.equal(byId(logs, {}, last90).energy.entries.length, 4)
})

test('the next start belongs only to its own cycle, including across a year boundary', () => {
  const previous = patternWindow('cycle', today, history, '2025-12-04')
  const current = patternWindow('cycle', today, history)
  assert.deepEqual(previous, { from: '2025-12-04', to: '2026-01-01', days: 29 })
  assert.deepEqual(current, { from: '2026-01-02', to: today, days: 3 })
  const logs = { '2026-01-01': { pain: 5 }, '2026-01-02': { pain: 0 } }
  assert.equal(byId(logs, {}, previous).pain.entries[0].label, 'Pain')
  assert.deepEqual(byId(logs, {}, current).pain.groups, [{ label: 'No pain', count: 1 }])
  assert.equal(patternWindow('cycle', today, { current: null, intervals: [] }), null)
  assert.deepEqual(patternWindow('cycle', today, history, 'removed-start'), current)
})

test('only topic answers count, including explicit zero, mixed feelings and negative answers', () => {
  const topics = byId({
    '2025-12-12': { energy: 2, symptoms: ['Fatigue', 'Skin breakout'], mood: 'Good', pain: 0, skinBreakout: true },
    '2025-12-13': { energy: 4, mood: 'Mixed / not sure', skinBreakout: false, pain: 5 },
    '2025-12-14': { energy: 5, mood: 'Good' },
    '2025-12-15': { checkinCompleted: true, sleepHours: 'Prefer not to say', rested: 'Not sure' },
  })
  assert.equal(topics.energy.summary, 'Low on 1 of 3 days')
  assert.equal(topics.mood.summary, 'Mostly good')
  assert.equal(topics.mood.entries[1].label, 'Mixed / not sure')
  assert.equal(topics.pain.summary, 'On 1 of 2 days')
  assert.equal(topics.skin.entries.length, 2)
  assert.equal(topics.sleep.entries.length, 0)
  for (const topic of Object.values(topics)) {
    assert.equal(topic.groups.reduce((sum, group) => sum + group.count, 0), topic.entries.length)
  }
})

test('disabled topics are absent and sleep is counted only once per date', () => {
  const logs = { [today]: { sleepHours: 'Under 6', rested: 'Not rested', symptoms: ['Sleep trouble'], skinBreakout: false } }
  assert.equal(byId(logs).sleep.entries.length, 1)
  const hidden = byId(logs, {}, last30, { trackingModules: { core: true, sleep: false, skinHair: false } })
  assert.equal(hidden.skin, undefined)
  assert.equal(hidden.sleep, undefined)
})

test('fatigue and short sleep do not overwrite a different energy or rest answer', () => {
  const topics = byId({
    '2026-01-01': { energy: 4, symptoms: ['Fatigue'], sleepHours: 'Under 6', rested: 'Rested' },
    '2026-01-02': { energy: 4, rested: 'Somewhat rested' },
    '2026-01-03': { energy: 3, rested: 'Rested' },
  })
  assert.equal(topics.energy.summary, 'Low or tired · 1 day')
  assert.equal(topics.energy.entries.at(-1).detail, 'Good · Fatigue')
  assert.equal(topics.sleep.summary, '1 short night')
  assert.equal(topics.sleep.entries.at(-1).detail, 'Under 6 h · Rested')
})

test('only recorded flow amounts count, ignoring unconfirmed days, corrections and missing flow', () => {
  const topics = byId({
    '2025-12-30': { period: true, flow: 'heavy' },
    '2025-12-31': { period: true, flow: 'medium' },
  }, {
    '2025-12-30': { period: false, status: 'not_period' },
    '2025-12-31': { period: true, flow: 'light' },
    '2026-01-01': { period: true },
    '2026-01-02': { period: true, status: 'confirmed', flow: 'heavy' },
    '2026-01-03': { status: 'possible', period: false, flow: 'heavy' },
  })
  assert.deepEqual(topics.flow.entries.map(row => row.label), ['Heavy', 'Light'])
  assert.equal(topics.flow.summary, '1 heavy day')
})
