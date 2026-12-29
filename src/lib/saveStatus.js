// An acknowledgement covers only the version that was actually written.
// A new edit is pending even before its debounced request starts.
const pending = Object.freeze({ state: 'saving' })
export function currentSyncStatus(attempt, version) {
  return attempt.version === version ? attempt : pending
}

export function saveLabel(status, success = 'Saved') {
  if (status.state === 'synced') return success
  if (status.state === 'saving' || status.state === 'idle') return 'Saving…'
  return 'Not saved'
}
