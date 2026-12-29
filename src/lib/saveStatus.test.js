import test from 'node:test'
import assert from 'node:assert/strict'
import { currentSyncStatus, saveLabel } from './saveStatus.js'

test('a pending edit cannot inherit a success or failure from an earlier write', () => {
  const first = {}
  const second = {}
  for (const state of ['synced', 'blocked', 'error']) {
    assert.equal(saveLabel(currentSyncStatus({ state, version: first }, second)), 'Saving…')
  }
  assert.equal(saveLabel(currentSyncStatus({ state: 'synced', version: second }, second), 'Check-in saved'), 'Check-in saved')
})

test('only confirmed writes show Saved', () => {
  for (const state of ['offline', 'blocked', 'device-error', 'error']) {
    assert.equal(saveLabel({ state }), 'Not saved')
  }
  assert.equal(saveLabel({ state: 'idle' }), 'Saving…')
  assert.equal(saveLabel({ state: 'synced' }), 'Saved')
})
