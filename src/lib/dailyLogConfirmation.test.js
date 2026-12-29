import test from 'node:test'
import assert from 'node:assert/strict'
import { dailyLogConfirmation } from './dailyLogConfirmation.js'

test('a mood-only check-in makes no claim about unreported symptoms', () => {
  assert.equal(dailyLogConfirmation({ vibeLabel: 'Good' }), 'feeling good')
})

test('includes pain when no symptom chips were selected', () => {
  assert.equal(
    dailyLogConfirmation({ pain: 2, symptoms: [] }),
    'pain 2/10 · no other symptoms',
  )
})

test('keeps feeling, pain, and symptom count in one short summary', () => {
  assert.equal(
    dailyLogConfirmation({ vibeLabel: 'Good', pain: 4, symptoms: ['Cramps'] }),
    'feeling good · pain 4/10 · 1 symptom',
  )
})
