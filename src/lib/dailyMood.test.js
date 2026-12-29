import test from 'node:test'
import assert from 'node:assert/strict'
import { DAILY_MOODS, MIXED_MOOD, moodFields, moodFromLog } from './dailyMood.js'

test('Home and the full log can reopen each other’s mood choices', () => {
  for (const choice of [...DAILY_MOODS, MIXED_MOOD, null]) {
    assert.equal(moodFromLog(moodFields(choice)), choice)
  }
})

test('the five faces retain the existing scale when reopening a day', () => {
  assert.deepEqual(DAILY_MOODS.map(({ label, value }) => [label, value]), [
    ['Low', 1], ['Meh', 2], ['Okay', 3], ['Good', 4], ['Great', 5],
  ])
  for (const mood of DAILY_MOODS) assert.equal(moodFromLog({ vibe: mood.value }), mood)
  assert.equal(moodFromLog({ mood: 'Awful' }).value, 1)
  assert.equal(moodFromLog({ vibeLabel: 'rough' }).value, 2)
  assert.equal(moodFromLog({ mood: 'Low', vibe: 2 }).value, 2)
})

test('mixed is distinct from both a score and a skipped question', () => {
  assert.equal(moodFromLog({ vibeLabel: 'mixed' }), MIXED_MOOD)
  assert.equal(moodFromLog({ mood: 'Mixed / not sure' }), MIXED_MOOD)
  assert.equal(MIXED_MOOD.value, undefined)
  assert.equal(moodFromLog({}), null)
})
