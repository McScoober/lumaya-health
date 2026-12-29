const MAISIE_STORAGE_KEYS = new Set([
  'maisie.identity',
  'maisie.savedArticles',
  'maisie.savedVisuals',
  'maisie.dailyLog.openClusters',
  'maisie-wellbeing-favorites-v1',
])

const MAISIE_STORAGE_PREFIXES = [
  'maisie.guestTracker.',
  'maisie.pendingSignup.',
  'maisie.routePreferences.',
  'maisie.pilot-consent.',
  'maisie.pilot-usage.',
  'maisie.pilot-daily-active.',
  'maisie.pilot-pending-metrics.',
  'maisie.health.',
]

function isMaisieDeviceKey(key) {
  return MAISIE_STORAGE_KEYS.has(key) || MAISIE_STORAGE_PREFIXES.some((prefix) => key.startsWith(prefix))
}

export function clearMaisieDeviceStorage(storage) {
  if (!storage) return []
  const removed = []
  for (let index = storage.length - 1; index >= 0; index -= 1) {
    const key = storage.key(index)
    if (!key || !isMaisieDeviceKey(key)) continue
    storage.removeItem(key)
    removed.push(key)
  }
  return removed
}
