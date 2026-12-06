import test from 'node:test'
import assert from 'node:assert/strict'
import { loadedFounderProfile } from './founderHistory.js'
import { buildFounderTestProfile, FOUNDER_TEST_PROFILES } from '../engine/fixtures/founderTestProfiles.js'
import { migrateStoreV3 } from '../state/storeMigration.js'

test('only loaded test scenarios are identified, including existing unmarked test profiles', () => {
  assert.equal(loadedFounderProfile({ accountId: 'a', identity: { name: 'Ahoo' } }), null)
  assert.equal(loadedFounderProfile({ identity: { name: 'Priya Test' } }), null)
  assert.equal(loadedFounderProfile({ accountId: 'a', identity: { name: 'Priya' } }), null)
  assert.equal(loadedFounderProfile({ accountId: 'a', identity: { name: 'Priya Test' } }).id, 'priya')
  assert.equal(loadedFounderProfile({ accountId: 'a', profile: { founderTestProfileId: 'unknown' } }), null)
})

test('all twelve scenarios keep their identity through state normalization', () => {
  for (const { id } of FOUNDER_TEST_PROFILES) {
    const state = migrateStoreV3({ ...buildFounderTestProfile(id), accountId: 'a' })
    assert.equal(loadedFounderProfile(state).id, id)
  }
})
