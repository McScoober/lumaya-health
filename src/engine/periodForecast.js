import { ruleValue } from './rules/config.js'
import { addDays, dateKeyLocal, diffDays, periodGroups, periodStartKeys, startOfDay } from './cyclePredictor.js'

export const PERIOD_FORECAST_VERSION = 'period-forecast-v2'
export const PLANNING_MONTHS = 6
const ROUGH_RADIUS_DAYS = 3
export const MIN_CYCLE_DAYS = ruleValue('cycle.minimumPredictionDays')
export const MAX_CYCLE_DAYS = ruleValue('cycle.maximumPredictionDays')
export const validCycleLength = days => Number.isInteger(days) && days >= MIN_CYCLE_DAYS && days <= MAX_CYCLE_DAYS
// Key the interval, never a single start. Editing either endpoint makes the
// old preference inapplicable, and adjacent cycles keep their own lengths.
export const forecastCycleKey = ({ from, to }) => from + '/' + to

function median(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a - b)
  const middle = Math.floor(sorted.length / 2)
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2
}

function weightedMedian(values) {
  if (!values.length) return null
  const sorted = [...values].sort((a, b) => a.value - b.value)
  const totalWeight = sorted.reduce((sum, item) => sum + item.weight, 0)
  let cumulative = 0
  for (const item of sorted) {
    cumulative += item.weight
    if (cumulative >= totalWeight / 2) return item.value
  }
  return sorted.at(-1).value
}

export function intervalsFromStarts(starts) {
  return starts.slice(1).map((key, index) => ({
    from: starts[index],
    to: key,
    days: diffDays(new Date(`${key}T00:00:00`), new Date(`${starts[index]}T00:00:00`)),
  })).filter((interval) => interval.days > 0)
}

function observedPeriodDuration(periodLogs, excludedStarts) {
  const completedLengths = periodGroups(periodLogs).flatMap(run => {
    if (excludedStarts.has(run[0]) || periodLogs[run[0]].status === 'continued') return []
    // A user can link two sets of days without confirming the gap between them.
    if (diffDays(new Date(run.at(-1) + 'T00:00:00'), new Date(run[0] + 'T00:00:00')) + 1 !== run.length) return []
    const nextDay = dateKeyLocal(addDays(new Date(`${run.at(-1)}T00:00:00`), 1))
    const explicitlyEnded = isConfirmedNonPeriodDay(periodLogs[nextDay])
    return explicitlyEnded ? [run.length] : []
  })
  return {
    completedPeriodCount: completedLengths.length,
    typicalPeriodLength: completedLengths.length >= ruleValue('forecast.minimumCompletedPeriodsForDuration')
      ? median(completedLengths)
      : null,
  }
}

// Auto-suggested days also carry period:false until the user answers.
export function isConfirmedNonPeriodDay(log) {
  return log?.status === 'not_period' || (log?.period === false && log.status !== 'possible')
}

// Planning windows never reset the cycle day, create observations, or
// schedule notifications. Only the primary learned range does the latter.
function calendarPlan({ today, lastStart, usable, usualCycleLength, cycleLength, status,
  spread, radius, displayable, possibleMissedLog, onBirthControl }) {
  const empty = planningMode => ({ planningMode, calendarWindows: [] })
  if (onBirthControl) return empty('off')
  if (!lastStart) return empty('no-start')
  const initial = status === 'insufficient-data'
  if (initial && !validCycleLength(usualCycleLength)) return empty('needs-length')

  const required = ruleValue('cycle.predictionCyclesRequired')
  const lengths = usable.slice(-required).map(row => row.days)
  const supported = lengths.length === required && lengths.every(validCycleLength) &&
    validCycleLength(cycleLength) && !possibleMissedLog
  const shortest = Math.min(...lengths)
  const longest = Math.max(...lengths)
  const stableSpread = ruleValue('forecast.highConfidenceSpreadDays')
  const consistent = supported && displayable && spread <= stableSpread && longest - shortest <= 2 * stableSpread
  const maxDays = ruleValue('forecast.maximumDisplayRangeDays')
  const length = initial ? usualCycleLength : cycleLength
  const start = new Date(lastStart + 'T00:00:00')
  let mode = 'limited'
  let before = radius
  let after = radius
  if (initial) {
    mode = 'initial'
    before = after = ROUGH_RADIUS_DAYS
  } else if (consistent) {
    mode = 'extended'
  } else if (supported) {
    // Use the span of recent lengths for a broad planning range. Avoid
    // compressing a very uncertain prediction into a single calendar week.
    mode = 'variable'
    const padding = displayable ? Math.max(ROUGH_RADIUS_DAYS, radius) : ROUGH_RADIUS_DAYS
    before = Math.max(padding, length - shortest)
    after = Math.max(padding, longest - length)
    if (before + after + 1 > maxDays) return empty('uncertain')
  } else if (!displayable) {
    return empty('uncertain')
  }

  const calendarWindows = []
  const through = new Date(today.getFullYear(), today.getMonth() + PLANNING_MONTHS + 1, 0)
  // Include full windows for starts in the next six calendar months.
  // Shorter cycles can have two starts in one month, longer ones can skip one.
  const room = Math.floor((maxDays - before - after - 1) / 2)
  const limit = mode === 'extended' ? Math.floor(diffDays(through, start) / length)
    : mode === 'variable' && room > 0 ? 2 : 1
  for (let number = 1; number <= limit; number++) {
    const centre = addDays(start, number * length)
    const extra = Math.min(number - 1, room)
    const earliestStart = addDays(centre, -before - extra)
    const latestStart = addDays(centre, after + extra)
    if (latestStart < startOfDay(today)) return empty('past')
    calendarWindows.push({ number, earliestStart, latestStart })
  }
  return { planningMode: mode, calendarWindows }
}

export function buildPeriodForecast({ periodLogs = {}, additionalStartDates = [], today = new Date(),
  onBirthControl = false, usualCycleLength = null, excludedForecastCycles = [] } = {}) {
  const starts = [...new Set([
    ...periodStartKeys(periodLogs),
    ...additionalStartDates.filter((value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)),
  ])].sort()
  const intervals = intervalsFromStarts(starts)
  const excluded = new Set(Array.isArray(excludedForecastCycles) ? excludedForecastCycles : [])
  const excludedStarts = new Set()
  const included = intervals.filter(interval => {
    if (!excluded.has(forecastCycleKey(interval))) return true
    excludedStarts.add(interval.from)
    return false
  })
  const recent = included.slice(-ruleValue('forecast.maximumIntervals'))
  const rawMedian = median(recent.map((interval) => interval.days))
  const possibleMissedLog = rawMedian === null ? null : recent.find((interval) =>
    interval.days > rawMedian * ruleValue('forecast.possibleMissedLogMultiplier'),
  ) || null
  const usable = possibleMissedLog
    ? recent.filter((interval) => interval !== possibleMissedLog)
    : recent
  const weighted = usable.map((interval, index) => ({
    value: interval.days,
    weight: index + 1,
  }))
  const cycleLength = weightedMedian(weighted)
  const deviations = usable.map((interval) => Math.abs(interval.days - cycleLength))
  const spread = deviations.length ? 1.4826 * median(deviations) : null
  const eligible = included.length >= ruleValue('forecast.minimumStarts') - 1 && cycleLength !== null && !onBirthControl
  const radius = eligible
    ? Math.max(ruleValue('forecast.minimumRangeRadiusDays'), Math.ceil(ruleValue('forecast.rangeSpreadMultiplier') * spread))
    : null
  const displayable = eligible && (radius * 2 + 1) <= ruleValue('forecast.maximumDisplayRangeDays')
  const lastStart = starts.at(-1) || null
  const expectedStart = eligible ? addDays(new Date(`${lastStart}T00:00:00`), Math.round(cycleLength)) : null
  const earliestStart = expectedStart ? addDays(expectedStart, -radius) : null
  const latestStart = expectedStart ? addDays(expectedStart, radius) : null
  const daysUntil = expectedStart ? diffDays(expectedStart, startOfDay(today)) : null
  const confidence = !eligible ? 'not-enough-data'
    : usable.length < 3 || spread >= ruleValue('forecast.lowConfidenceSpreadDays') ? 'low'
      : usable.length >= ruleValue('forecast.highConfidenceMinimumIntervals') && spread <= ruleValue('forecast.highConfidenceSpreadDays') ? 'higher'
        : 'building'
  const status = !eligible ? 'insufficient-data'
    : !displayable ? 'too-variable'
      : diffDays(today, latestStart) > 0 ? 'later-than-range'
      : diffDays(today, earliestStart) >= 0 ? 'within-range'
        : 'upcoming'
  const duration = observedPeriodDuration(periodLogs, excludedStarts)
  const plan = calendarPlan({ today, lastStart, usable, usualCycleLength, cycleLength, status,
    spread, radius, displayable, possibleMissedLog, onBirthControl })

  return {
    version: PERIOD_FORECAST_VERSION,
    ...plan,
    excludedCount: excludedStarts.size,
    eligible,
    displayable,
    reason: onBirthControl ? 'birth-control-schedule' : eligible ? null : 'insufficient-data',
    status,
    confidence,
    startCount: starts.length,
    intervalCount: usable.length,
    cycleLength: eligible ? cycleLength : null,
    periodLength: duration.typicalPeriodLength,
    completedPeriodCount: duration.completedPeriodCount,
    spreadDays: eligible ? spread : null,
    radiusDays: radius,
    lastStart,
    expectedStart,
    earliestStart,
    latestStart,
    daysUntil,
    possibleMissedLog: possibleMissedLog ? {
      from: possibleMissedLog.from,
      to: possibleMissedLog.to,
      days: possibleMissedLog.days,
      suggestedStart: addDays(new Date(`${possibleMissedLog.from}T00:00:00`), Math.round(rawMedian)),
    } : null,
  }
}

export function isInForecastRange(forecast, date = new Date()) {
  if (!forecast?.displayable || !forecast.earliestStart || !forecast.latestStart) return false
  const day = startOfDay(date)
  return day >= startOfDay(forecast.earliestStart) && day <= startOfDay(forecast.latestStart)
}

export function forecastDateKey(date) {
  return date ? dateKeyLocal(date) : null
}
