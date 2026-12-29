// The five positions keep the existing 1–5 scale. Mixed has no numeric score.
export const DAILY_MOODS = [
  { key: 'low', label: 'Low', value: 1 },
  { key: 'meh', label: 'Meh', value: 2 },
  { key: 'okay', label: 'Okay', value: 3 },
  { key: 'good', label: 'Good', value: 4 },
  { key: 'great', label: 'Great', value: 5 },
]
export const MIXED_MOOD = { key: 'mixed', label: 'Mixed / not sure' }

export const ENERGY_OPTIONS = [
  { value: 1, label: 'Very low' }, { value: 2, label: 'Low' }, { value: 3, label: 'Okay' },
  { value: 4, label: 'Good' }, { value: 5, label: 'High' },
]

export function moodFields(option) {
  return { mood: option?.label, vibe: option?.value, vibeLabel: option?.key }
}

export function moodFromLog(log = {}) {
  // Older entries used Awful/Rough, and some test profiles paired Low with 2.
  const scored = DAILY_MOODS.find((mood) => mood.value === log.vibe)
  if (scored) return scored
  const label = String(log.vibeLabel || log.mood || '').toLowerCase()
  if (label === 'mixed' || label === MIXED_MOOD.label.toLowerCase()) return MIXED_MOOD
  const key = label === 'awful' ? 'low' : label === 'rough' ? 'meh' : label
  return DAILY_MOODS.find((mood) => mood.key === key) || null
}
