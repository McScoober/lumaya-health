// Only these settings can be saved. Tasks and notes stay in the open activity.
export const SHORTCUTS_KEY = 'maisie-wellbeing-favorites-v1'

export const toolOptions = {
  reset: { seconds: [60], mode: ['follow', 'trace', 'notice'] },
  focus: { seconds: [300, 600, 900], sound: ['off', 'rain', 'waves'] },
  'wind-down': { seconds: [120, 300, 600], sound: ['off', 'rain', 'waves'] },
  move: { seconds: [30, 120], position: ['seated', 'standing'], move: ['shoulders', 'reach', 'feet'] },
}

export function toolSettings(id, saved) {
  const settings = { id }
  for (const [key, choices] of Object.entries(toolOptions[id])) {
    settings[key] = choices.includes(saved?.[key]) ? saved[key] : choices[0]
  }
  return settings
}

export function parseShortcuts(raw) {
  try {
    const entries = JSON.parse(raw)
    if (!Array.isArray(entries)) return []
    // Previous favourites were an array of IDs without any settings.
    const valid = new Map()
    for (const entry of entries) {
      const id = typeof entry === 'string' ? entry : entry?.id
      if (typeof id === 'string' && Object.hasOwn(toolOptions, id)) valid.set(id, toolSettings(id, entry))
    }
    return [...valid.values()]
  } catch {
    return []
  }
}

export function durationLabel(seconds) {
  return seconds < 60 ? `${seconds} sec` : `${seconds / 60} min`
}

export function clockLabel(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
}

// The deadline is authoritative, including after a suspended tab. Pausing
// freezes exact milliseconds, even when the visible timer rounds up.
export function sessionClock(clock, action) {
  const { type, now } = action
  if (type === 'setup') return null
  if (type === 'start') {
    const remaining = action.seconds * 1000
    return { deadline: now + remaining, remaining, early: false }
  }
  if (!clock || !clock.remaining) return clock
  const remaining = clock.deadline === null ? clock.remaining : Math.min(clock.remaining, Math.max(0, clock.deadline - now))
  if (!remaining || type === 'finish') return { deadline: null, remaining: 0, early: remaining > 0 }
  if (type === 'pause') return { ...clock, deadline: null, remaining }
  if (type === 'resume') return { ...clock, deadline: now + remaining, remaining }
  if (type === 'skip') {
    const step = action.stepSeconds * 1000
    const next = Math.floor((remaining - 1) / step) * step
    return { remaining: next, deadline: next && clock.deadline !== null ? now + next : null, early: !next }
  }
  return { ...clock, remaining }
}
