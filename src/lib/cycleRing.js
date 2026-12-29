import { ruleValue } from '../engine/rules/config.js'

// The reference scale belongs to the drawing only. Never use it to assign a
// phase, create a forecast or restart a cycle.
const guideDays = ruleValue('cycle.defaultLengthDays')
const guide = [
  { phase: 'menstrual', offset: 0, size: 19 },
  { phase: 'follicular', offset: 19, size: 32 },
  { phase: 'ovulation', offset: 51, size: 11 },
  { phase: 'luteal', offset: 62, size: 38 },
]

export function cycleRingLayout({ day, bands, length, fraction, phase, recordedToday, reason }) {
  const personal = bands.length === guide.length && fraction != null
  const sections = personal ? bands.map(({ phase, firstDay, days }) => ({
    phase, offset: 100 * (firstDay - 1) / length, size: 100 * days / length,
  })) : guide
  if (!day) return { sections, marker: null, current: null }

  const scale = length || guideDays
  const progress = fraction ?? (day - 0.5) / scale
  const current = recordedToday ? 'menstrual' : phase
  if (current) {
    // A recorded period takes priority even if it outlasts the example arc.
    const section = sections.find(item => item.phase === current)
    const inset = Math.min(1.5, section.size / 2)
    const angle = personal && phase === current ? fraction * 360
      : Math.max(section.offset + inset, Math.min(progress * 100, section.offset + section.size - inset)) * 3.6
    return { sections, current, marker: { kind: recordedToday ? 'logged' : 'estimate', angle } }
  }

  // Stop the open marker at the end of the scale until another start is
  // logged, while the number keeps counting.
  const pastScale = day > scale || reason === 'past-length'
  const angle = 360 * (pastScale ? 1 - 0.5 / scale : progress)
  return { sections, current: null, marker: { kind: 'count', angle, scale, pastScale } }
}
