import { SYMPTOM_CLUSTERS } from '../content/symptomClusters.js'
import { hasLowEnergy } from '../engine/bodySignals.js'
import { addDays, dateKeyLocal } from '../engine/cyclePredictor.js'
import { ROUTE_WINDOWS } from '../engine/routeSummary.js'
import { recordedFlow } from './bodyPatterns.js'
import { calendarDate } from './calendar.js'
import { hasDailyAnswers } from './dailyLogConfirmation.js'

const symptoms = new Map(SYMPTOM_CLUSTERS.flatMap(group =>
  group.symptoms.map(name => [name.toLowerCase(), name])))

export const observationRanges = Object.entries(ROUTE_WINDOWS).map(([value, window]) => ({
  value, label: window.days ? `Last ${window.days} days` : 'All loaded days',
}))

export function symptomLabel(name) {
  if (name === 'Skin breakout') return 'skin breakouts'
  if (name === 'Headache') return 'headaches'
  return name.toLowerCase()
}

// These are counts of recorded days, not inferred symptoms or clinical flags.
export function symptomObservations({ dailyLogs = {}, periodLogs = {} }, range, today = dateKeyLocal()) {
  const days = ROUTE_WINDOWS[range].days
  const start = days ? dateKeyLocal(addDays(calendarDate(today), 1 - days)) : null
  const dates = new Set([...Object.keys(dailyLogs), ...Object.keys(periodLogs)])
  const groups = new Map()
  const checkins = []
  for (const date of [...dates].sort().reverse()) {
    if (date > today || (start && date < start) || !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
      dateKeyLocal(calendarDate(date)) !== date) continue
    const log = dailyLogs[date] || {}
    if (hasDailyAnswers(log)) checkins.push(date)
    const reported = new Set()
    for (const value of Array.isArray(log.symptoms) ? log.symptoms : []) {
      const name = symptoms.get(String(value).toLowerCase())
      if (name) reported.add(name === 'Fatigue' ? 'Low energy or fatigue' : name)
    }
    if (Number.isInteger(log.energy) && log.energy > 0 && hasLowEnergy({ energy: log.energy })) {
      reported.add('Low energy or fatigue')
    }
    if (log.skinBreakout === true) reported.add('Skin breakout')
    if (recordedFlow(log, periodLogs[date])?.value === 'heavy') reported.add('Heavy flow')
    if (Number.isInteger(log.pain) && log.pain > 0 && log.pain <= 10) reported.add('Pain')

    for (const name of reported) {
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name).push(date)
    }
  }
  if (!groups.size && checkins.length) return [{ name: 'Check-ins', dates: checkins }]
  // Avoid two near-identical cards when pain scores only accompany cramps.
  const cramps = new Set(groups.get('Cramps'))
  if (groups.get('Pain')?.every(date => cramps.has(date))) groups.delete('Pain')
  return Array.from(groups, ([name, dates]) => ({ name, dates }))
    .sort((a, b) => b.dates.length - a.dates.length || b.dates[0].localeCompare(a.dates[0]) || a.name.localeCompare(b.name))
}
