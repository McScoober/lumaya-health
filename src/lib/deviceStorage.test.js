import test from 'node:test'
import assert from 'node:assert/strict'
import { clearMaisieDeviceStorage } from './deviceStorage.js'

function storage(initial = {}) {
  const values = new Map(Object.entries(initial))
  return {
    get length() { return values.size },
    key: (index) => [...values.keys()][index] ?? null,
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('clears all app-owned device information without touching unrelated storage', () => {
  const device = storage({
    'maisie.guestTracker.v3': 'tracker',
    'maisie.pendingSignup.v1': 'draft',
    'maisie.routePreferences.v1': 'route',
    'maisie.pilot-consent.v2.user-id': 'consent',
    'maisie.pilot-usage.v1': 'usage',
    'maisie.pilot-daily-active.v1': 'daily',
    'maisie.pilot-pending-metrics.v1': 'pending',
    'maisie.savedArticles': 'articles',
    'maisie.savedVisuals': 'visuals',
    'maisie.dailyLog.openClusters': 'sections',
    'maisie-wellbeing-favorites-v1': 'favourites',
    'maisie.health.legacy': 'legacy',
    'another-app.preference': 'keep',
  })

  const removed = clearMaisieDeviceStorage(device)

  assert.equal(removed.length, 12)
  assert.equal(device.length, 1)
  assert.equal(device.getItem('another-app.preference'), 'keep')
  assert.equal(device.getItem('maisie.guestTracker.v3'), null)
  assert.equal(device.getItem('maisie.pilot-consent.v2.user-id'), null)
  assert.equal(device.getItem('maisie.pilot-usage.v1'), null)
})
