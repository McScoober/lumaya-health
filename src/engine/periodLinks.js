import { diffDays, NEARBY_PERIOD_DAYS, periodGroups } from './cyclePredictor.js'

function nearby(before, after) {
  if (!before) return false
  const days = diffDays(new Date(after + 'T12:00:00'), new Date(before + 'T12:00:00'))
  return days > 1 && days <= NEARBY_PERIOD_DAYS
}

// Corrections belong to the first saved day after a gap, even for backfilled dates.
export function periodLinkForDate(logs, key) {
  if (logs[key]?.period !== true) return null
  const blocks = periodGroups(logs, false)
  const index = blocks.findIndex(block => block[0] === key)
  const previous = blocks[index - 1]?.at(-1)
  if (!nearby(previous, key)) return null
  return { previous, linked: logs[key].status === 'continued' }
}

// Only offer a continuation after the user selects Yes on an estimated day.
// Consecutive dates already belong to one block. Never fill an unreported gap.
export function suggestedPeriodLink(logs, key) {
  const day = logs[key]
  if (day?.status !== 'possible' || !day.estimatedFrom) return null
  const group = periodGroups(logs).find(days => days[0] === day.estimatedFrom)
  const previous = group?.filter(date => date < key).at(-1)
  return nearby(previous, key) ? { previous, linked: true } : null
}

// Keep a link on the first recorded day of a separated block. Moving its
// edge must not create an extra start or link it to an unrelated older period.
export function applyPeriodLinks(previous, edited, choices = {}) {
  const original = new Map()
  for (const group of periodGroups(previous)) {
    for (const key of group) original.set(key, group[0])
  }
  const originalBlocks = new Map()
  for (const block of periodGroups(previous, false)) {
    for (const key of block) originalBlocks.set(key, block[0])
  }
  const blocks = periodGroups(edited, false)
  // Look across newly added blocks for the saved days on either side.
  // Backfilling inside an explicit link should preserve that link.
  const retained = blocks.flat().filter(key => original.has(key))
  let cursor = 0
  const next = { ...edited }
  for (const [i, block] of blocks.entries()) {
    const first = block[0]
    const prior = blocks[i - 1]
    while (cursor < retained.length && retained[cursor] < first) cursor++
    const left = retained[cursor - 1]
    const right = retained[cursor]
    const wasLinked = left && right && original.get(left) === original.get(right)
      && originalBlocks.get(left) !== originalBlocks.get(right)
    // A loaded page may begin halfway through a period. An absent anchor
    // isn't a deletion. Only break a known link or honour an explicit choice.
    const oldEdge = originalBlocks.get(right)
    const partial = right <= block.at(-1) && previous[oldEdge]?.status === 'continued' && original.get(right) === oldEdge
    const same = choices[first]
      ? choices[first] === 'same' && nearby(prior?.at(-1), first)
      : partial || (wasLinked && nearby(prior?.at(-1), first))
    for (const key of block) {
      if (key === first && same) {
        if (next[key].status !== 'continued') next[key] = { ...next[key], status: 'continued', periodStart: false }
      } else if (next[key].status === 'continued' || (key === first && choices[first] === 'new')) {
        next[key] = { ...next[key], status: 'confirmed', periodStart: key === first }
      }
    }
  }
  return next
}
