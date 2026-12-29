import { dateKeyLocal, diffDays, periodStartKeys } from './cyclePredictor.js'
import { intervalsFromStarts } from './periodForecast.js'
import { hasDailyAnswers } from '../lib/dailyLogConfirmation.js'

const localDate = (key) => new Date(`${key}T12:00:00`)
const isRecorded = (day) => day?.period === true && day.status !== 'possible' && day.status !== 'not_period'

// The account loads recent days plus start dates for older cycles. A day
// corrected locally takes precedence over its last synchronized summary.
export function recordedCycleHistory(periodLogs = {}, summaries = [], today = dateKeyLocal()) {
  const recorded = {}
  function include(key, entry = { period: true }) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(key) || key > today || dateKeyLocal(localDate(key)) !== key) return
    recorded[key] = entry
  }
  for (const { start_date: key } of summaries) {
    if (!periodLogs[key]) include(key)
  }
  for (const [key, day] of Object.entries(periodLogs)) {
    if (isRecorded(day)) include(key, day)
  }
  const starts = periodStartKeys(recorded)
  const latest = starts.at(-1)
  return {
    intervals: intervalsFromStarts(starts),
    current: latest ? { start: latest, day: diffDays(localDate(today), localDate(latest)) + 1 } : null,
  }
}

// The second start belongs to the following cycle.
export function cycleEntries({ from, to }, periodLogs, dailyLogs) {
  const inCycle = (key) => key >= from && key < to
  const bleeding = Object.keys(periodLogs).filter((key) => inCycle(key) && isRecorded(periodLogs[key])).sort()
  const checkins = Object.keys(dailyLogs).filter((key) => inCycle(key) && hasDailyAnswers(dailyLogs[key])).sort()
  return { bleeding, checkins }
}

export function periodDate(key, year = false) {
  return localDate(key).toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
}

export function cycleDates({ from, to }, showYear = false) {
  const crossesYear = from.slice(0, 4) !== to.slice(0, 4)
  return `${periodDate(from, crossesYear)} → ${periodDate(to, crossesYear || showYear)}`
}
