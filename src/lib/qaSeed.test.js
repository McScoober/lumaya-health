import test from 'node:test'
import assert from 'node:assert/strict'
import { applyDevelopmentQaSeed, buildCareSignalQaState } from './qaSeed.js'
import { readGuestTracker } from './guestTracker.js'

function memoryStorage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('care-signal QA seed moves the ten-day scenario so its newest log is today', () => {
  const state = buildCareSignalQaState(new Date('2026-12-01T12:00:00'))
  assert.equal(Object.keys(state.dailyLogs).length, 10)
  assert.equal(Object.keys(state.dailyLogs).sort().at(-1), '2026-12-01')
  assert.equal(Object.keys(state.periodLogs).length, 4)
})

test('care-signal QA URL saves a guest profile and opens Home without reseeding', () => {
  const storage = memoryStorage()
  const history = { replaceState: (_state, _title, value) => { history.value = value } }
  const location = { href: 'http://127.0.0.1:5180/home?qa=care-signals' }

  assert.equal(applyDevelopmentQaSeed(location, history, storage, new Date('2026-12-01T12:00:00')), true)
  assert.equal(history.value, '/home?qaLoaded=care-signals')
  const saved = readGuestTracker(storage)
  assert.equal(saved.onboarded, true)
  assert.equal(saved.identity.name, 'QA review')
  assert.equal(Object.keys(saved.dailyLogs).length, 10)
})
