import test from 'node:test'
import assert from 'node:assert/strict'
import { accountCanUseFounderProfiles } from './founderTestAccess.js'

const user = { email: 'ahoo@example.com', app_metadata: {} }

test('founder profile access accepts an account metadata grant', () => {
  assert.equal(accountCanUseFounderProfiles({ ...user, app_metadata: { maisie_test_profiles: true } }), true)
})

test('founder profile access accepts only exact configured account emails', () => {
  assert.equal(accountCanUseFounderProfiles(user, { allowedEmails: 'ahoo@example.com, urvee@example.com' }), true)
  assert.equal(accountCanUseFounderProfiles({ ...user, email: 'other@example.com' }, { allowedEmails: 'ahoo@example.com, urvee@example.com' }), false)
})

test('founder profile access allows a development-only preview flag', () => {
  assert.equal(accountCanUseFounderProfiles(user, { dev: true, search: '?ff=test_profiles' }), true)
  assert.equal(accountCanUseFounderProfiles(user, { dev: false, search: '?ff=test_profiles' }), false)
})

test('founder profile access rejects guests and ordinary accounts', () => {
  assert.equal(accountCanUseFounderProfiles(null), false)
  assert.equal(accountCanUseFounderProfiles({ is_anonymous: true }), false)
  assert.equal(accountCanUseFounderProfiles(user), false)
})
