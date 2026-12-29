// ============================================================
// Cycle phase model & predictor (TRD Section 6.1)
// Four phases for non-BC users; a simpler active/break track for BC users.
// Cycle length is refined over time by daily check-ins, not a one-time estimate.
// ============================================================

import { ruleValue } from './rules/config.js'

export const PHASES = ['menstrual', 'follicular', 'ovulation', 'luteal']

export const PHASE_META = {
  menstrual:  { label: 'your period',  accent: 'var(--phase-menstrual)', soft: 'color-mix(in srgb, var(--blush) 24%, white)', mood: 'Cozy and low-key' },
  follicular: { label: 'building back up', accent: 'var(--phase-follicular)', soft: 'var(--sage-100)', mood: 'Rising energy' },
  ovulation:  { label: 'peak energy',  accent: 'var(--phase-ovulation)', soft: 'color-mix(in srgb, var(--gold) 22%, white)', mood: 'Peak energy' },
  luteal:     { label: 'winding down',     accent: 'var(--phase-luteal)', soft: 'var(--lavender-100)', mood: 'Winding down' },
  // BC track, neutral pink/berry tint
  bc_active:  { label: 'Steady',     accent: 'var(--pink-accent)', soft: 'var(--pink-light)', mood: 'Even keel' },
  bc_break:  { label: 'Break days',  accent: 'var(--pink-accent)', soft: 'var(--pink-light)', mood: 'Light week' },
  bc_generic: { label: 'This week',  accent: 'var(--pink-accent)', soft: 'var(--pink-light)', mood: 'Steady' },
}

const DEFAULT_CYCLE = ruleValue('cycle.defaultLengthDays')
const PERIOD_LEN = ruleValue('cycle.defaultPeriodDays')

const MS_DAY = 86400000
export function dateKeyLocal(d = new Date()) {
  const x = startOfDay(d)
  const y = x.getFullYear()
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function startOfDay(d) {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  return x
}

function parseDateLocal(value) {
  if (value instanceof Date) return value
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`)
  }
  return new Date(value)
}

function addDays(d, n) {
  const result = startOfDay(d)
  result.setDate(result.getDate() + n)
  return result
}
function diffDays(a, b) {
  return Math.round((startOfDay(a) - startOfDay(b)) / MS_DAY)
}

/**
 * Build a cycle model from the user's data.
 * @param opts.lastStart  ISO date of most recent period start (from check-in or daily logs)
 * @param opts.cycleLength computed cycle length in days (may be null)
 * @param opts.onBirthControl boolean
 * @param opts.predictionsReady boolean true only after enough full cycles exist
 * @param opts.bcSchedule { activeDays, breakDays } optional for BC users
 */
export function buildCycleModel(opts = {}) {
  const cycleLength = clamp(
    opts.cycleLength || DEFAULT_CYCLE,
    ruleValue('cycle.minimumPredictionDays'),
    ruleValue('cycle.maximumPredictionDays'),
  )
  const periodLen = opts.periodLength || PERIOD_LEN
  const lastStart = opts.lastStart ? startOfDay(parseDateLocal(opts.lastStart)) : null

  return {
    cycleLength,
    periodLen,
    lastStart,
    onBirthControl: !!opts.onBirthControl,
    bcSchedule: opts.bcSchedule || null,
    predictionsReady: !!opts.predictionsReady,
    hasData: !!lastStart,
  }
}

function clamp(n, lo, hi) {
  return Math.max(lo, Math.min(hi, n))
}

// Which phase is `date` in, given the model?
export function phaseForDate(model, date = new Date()) {
  if (!model.lastStart) return { phase: model.onBirthControl ? 'bc_generic' : null, dayOfCycle: null }

  const { cycleLength, periodLen } = model
  let dayOfCycle = ((diffDays(date, model.lastStart) % cycleLength) + cycleLength) % cycleLength

  if (model.onBirthControl) {
    // Simple active vs break/placebo split (6.1), using the configured defaults when unknown.
    const active = model.bcSchedule?.activeDays ?? ruleValue('cycle.birthControlActiveDays')
    const cyc = active + (model.bcSchedule?.breakDays ?? ruleValue('cycle.birthControlBreakDays'))
    const d = ((diffDays(date, model.lastStart) % cyc) + cyc) % cyc
    return { phase: d < active ? 'bc_active' : 'bc_break', dayOfCycle: d }
  }

  // Non-BC four-phase model
  const ovulationDay = cycleLength - ruleValue('cycle.lutealEstimateDays')
  let phase
  if (dayOfCycle < periodLen) phase = 'menstrual'
  else if (dayOfCycle < ovulationDay - ruleValue('cycle.ovulationWindowRadiusDays')) phase = 'follicular'
  else if (dayOfCycle <= ovulationDay + ruleValue('cycle.ovulationWindowRadiusDays')) phase = 'ovulation'
  else phase = 'luteal'
  return { phase, dayOfCycle }
}

// A confirmed period log is an observation, so it takes priority over the
// model's default five-day phase estimate. Consecutive confirmed days remain
// one period even when bleeding lasts longer than expected.
export function observedPeriodForDate(periodLogs = {}, date = new Date()) {
  const key = dateKeyLocal(date)
  if (periodLogs[key]?.period !== true) return null

  const days = periodGroups(periodLogs).find(group => group.includes(key))
  const startKey = days[0]
  const dayOfPeriod = diffDays(date, parseDateLocal(startKey)) + 1
  const loggedDays = days.indexOf(key) + 1
  return {
    startKey, dayOfPeriod,
    ...(loggedDays < dayOfPeriod && { loggedDays }),
  }
}

export function phaseForDateWithObservations(model, periodLogs = {}, date = new Date()) {
  const predicted = phaseForDate(model, date)
  const observedPeriod = observedPeriodForDate(periodLogs, date)
  if (!observedPeriod) return { ...predicted, observed: false, dayOfPeriod: null }

  return {
    ...predicted,
    phase: 'menstrual',
    observed: true,
    dayOfPeriod: observedPeriod.dayOfPeriod,
    observedPeriodStart: observedPeriod.startKey,
    loggedPeriodDays: observedPeriod.loggedDays,
  }
}

// Predicted next period start + the "period window" (6.2) used for daily check-ins.
export function predictPeriod(model, from = new Date()) {
  if (!model.lastStart) return null
  const { cycleLength, periodLen } = model
  const daysSince = diffDays(from, model.lastStart)
  const cyclesElapsed = Math.floor(daysSince / cycleLength)
  let nextStart = addDays(model.lastStart, (cyclesElapsed + 1) * cycleLength)
  // If we're currently mid-period, the "current" start is the relevant one.
  const dayOfCycle = ((daysSince % cycleLength) + cycleLength) % cycleLength
  const inPeriodNow = dayOfCycle < periodLen
  const currentStart = addDays(model.lastStart, cyclesElapsed * cycleLength)

  return {
    nextStart,
    daysUntil: diffDays(nextStart, from),
    windowStart: inPeriodNow ? currentStart : nextStart,
    windowEnd: addDays(inPeriodNow ? currentStart : nextStart, periodLen - 1),
    inPeriodWindow: inPeriodNow,
  }
}

export function isInPeriodWindow(model, date = new Date()) {
  const p = predictPeriod(model, date)
  if (!p) return false
  return diffDays(date, p.windowStart) >= 0 && diffDays(date, p.windowEnd) <= 0
}

// UX prompt threshold, not a rule about what counts as a typical cycle.
// Only an explicit answer links recorded days on opposite sides of a gap.
export const NEARBY_PERIOD_DAYS = 14

export function periodGroups(periodLogs = {}, joinContinuations = true) {
  const groups = []
  const keys = Object.keys(periodLogs).filter(key => periodLogs[key]?.period === true).sort()
  for (const key of keys) {
    const previous = groups.at(-1)
    const gap = previous && diffDays(parseDateLocal(key), parseDateLocal(previous.at(-1)))
    if (gap === 1 || (joinContinuations && gap > 1 && gap <= NEARBY_PERIOD_DAYS &&
        periodLogs[key].status === 'continued')) previous.push(key)
    else groups.push([key])
  }
  return groups
}

export function periodStartKeys(periodLogs = {}) {
  // A continuation at a page boundary is not evidence of a new start.
  return periodGroups(periodLogs).map(group => group[0])
    .filter(key => periodLogs[key].status !== 'continued')
}

export function fullCycleCount(periodLogs = {}) {
  return Math.max(0, periodStartKeys(periodLogs).length - 1)
}

export function hasThreeFullCycles(periodLogs = {}) {
  return fullCycleCount(periodLogs) >= ruleValue('cycle.predictionCyclesRequired')
}

// Calendar cells for a given month.
export function monthMatrix(model, year, month, dailyLogs = {}, periodLogs = {}) {
  const first = new Date(year, month, 1)
  const startDow = first.getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const cells = []
  for (let i = 0; i < startDow; i++) cells.push(null)
  const today = startOfDay(new Date())

  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month, d)
    const { phase } = phaseForDate(model, date)
    const key = dateKeyLocal(date)
    const legacyKey = date.toISOString().slice(0, 10)
    const logged = dailyLogs[key] || dailyLogs[legacyKey]
    const periodEntry = periodLogs[key] || periodLogs[legacyKey]
    const inWindow = isInPeriodWindow(model, date)
    const isPast = diffDays(date, today) < 0
    const isLogged = !!logged?.checkinCompleted ||
      logged?.vibe !== undefined ||
      logged?.mood !== undefined ||
      logged?.symptoms !== undefined ||
      logged?.pain !== undefined ||
      logged?.impact !== undefined
    const knownPeriodDay = model.lastStart &&
      diffDays(date, model.lastStart) >= 0 &&
      diffDays(date, model.lastStart) < model.periodLen
    cells.push({
      day: d,
      date,
      key,
      phase,
      isToday: diffDays(date, today) === 0,
      isLogged,
      loggedPeriod: periodEntry?.period === true || logged?.period === true || knownPeriodDay,
      predictedPeriod: inWindow && !isPast,
      actualPeriod: periodEntry?.period === true || logged?.period === true || knownPeriodDay,
    })
  }
  return cells
}

export { addDays, diffDays, startOfDay }
