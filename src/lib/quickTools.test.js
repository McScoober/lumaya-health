import test from 'node:test'
import assert from 'node:assert/strict'
import { clockLabel, durationLabel, parseShortcuts, sessionClock, toolSettings } from './quickTools.js'

test('shortcuts upgrade favourites, retain preferences and discard personal text', () => {
  assert.deepEqual(parseShortcuts(JSON.stringify([
    'reset', 'focus', 'missing', null, '__proto__',
    { id: 'focus', seconds: 600, sound: 'waves', task: 'private' },
    { id: 'move', seconds: -30, position: 'standing', move: 'feet' },
    { id: 'wind-down', sound: 'invalid', note: 'private' },
  ])), [
    { id: 'reset', seconds: 60, mode: 'follow' },
    { id: 'focus', seconds: 600, sound: 'waves' },
    { id: 'move', seconds: 30, position: 'standing', move: 'feet' },
    { id: 'wind-down', seconds: 120, sound: 'off' },
  ])
  assert.deepEqual(parseShortcuts('bad'), [])
  assert.deepEqual(parseShortcuts('{}'), [])
  assert.deepEqual(toolSettings('reset', { mode: 'trace', seconds: 1 }), { id: 'reset', seconds: 60, mode: 'trace' })
})

test('durations match the four quick starts', () => {
  assert.deepEqual(['reset', 'focus', 'wind-down', 'move'].map(id => durationLabel(toolSettings(id).seconds)),
    ['1 min', '5 min', '2 min', '30 sec'])
  assert.equal(clockLabel(303), '5:03')
  assert.equal(clockLabel(0), '0:00')
})

const start = seconds => sessionClock(null, { type: 'start', now: 1000, seconds })
test('a delayed tick catches up and a finished timer stays finished', () => {
  const running = sessionClock(start(120), { type: 'tick', now: 83700 })
  assert.equal(running.remaining, 37300)
  const ended = sessionClock(running, { type: 'tick', now: 130000 })
  assert.deepEqual(ended, { deadline: null, remaining: 0, early: false })
  assert.equal(sessionClock(ended, { type: 'resume', now: 150000 }), ended)
  assert.equal(sessionClock(ended, { type: 'setup' }), null)
})

test('a device clock adjustment cannot move a guided exercise before its first step', () => {
  const reset = sessionClock(start(60), { type: 'tick', now: -1000 })
  assert.equal(reset.remaining, 60000)
})

test('pause and resume preserve fractions of a second and exclude time on pause', () => {
  const paused = sessionClock(start(60), { type: 'pause', now: 3650 })
  assert.equal(paused.remaining, 57350)
  assert.equal(sessionClock(paused, { type: 'tick', now: 200000 }).remaining, 57350)
  const resumed = sessionClock(paused, { type: 'resume', now: 200000 })
  assert.equal(resumed.deadline, 257350)
  assert.equal(sessionClock(resumed, { type: 'finish', now: 200001 }).early, true)
  assert.equal(sessionClock(resumed, { type: 'finish', now: 257350 }).early, false)
})

test('skip jumps to the next move, preserves pause, and can end on the last move', () => {
  const skip = (clock, now) => sessionClock(clock, { type: 'skip', now, stepSeconds: 30 })
  const second = skip(start(120), 1000)
  assert.equal(second.remaining, 90000)
  assert.equal(second.deadline, 91000)
  const paused = sessionClock(second, { type: 'pause', now: 1450 })
  const third = skip(paused, 19000)
  assert.equal(third.deadline, null)
  assert.equal(third.remaining, 60000)
  const last = skip(third, 20000)
  assert.equal(last.remaining, 30000)
  assert.deepEqual(skip(last, 21000), { deadline: null, remaining: 0, early: true })
  assert.equal(skip(start(30), 1200).remaining, 0)
})
