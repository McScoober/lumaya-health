import { addDays, dateKeyLocal, phaseForDate } from './cyclePredictor.js'
import { isConfirmedNonPeriodDay } from './periodForecast.js'

export function phaseInBands(bands, day) {
  return bands.find(({ firstDay, days }) => day >= firstDay && day < firstDay + days)?.phase ?? null
}

// Use the same phase boundaries as the existing model, with the current
// cycle's recorded bleeding taking precedence over the typical duration.
function phaseBands(model, logs, current) {
  let periodLen = model.periodLen
  for (let index = 0; index < current.day; index++) {
    const log = logs[dateKeyLocal(addDays(model.lastStart, index))]
    if (isConfirmedNonPeriodDay(log)) {
      periodLen = Math.min(periodLen, index)
      break
    }
    if (log?.period === true) periodLen = Math.max(periodLen, index + 1)
  }
  const adjusted = { ...model, periodLen }
  const bands = []
  for (let index = 0; index < model.cycleLength; index++) {
    const { phase } = phaseForDate(adjusted, addDays(model.lastStart, index))
    if (bands.at(-1)?.phase === phase) bands.at(-1).days++
    else bands.push({ phase, firstDay: index + 1, days: 1 })
  }
  return bands
}

// Day numbers are one-based. Centre the marker inside its day, including
// the first and last days, so it never falls between adjacent colours.
export function cyclePosition(current, model, forecast, logs, today) {
  const count = {
    day: current?.day ?? null,
    start: current?.start ?? null,
    recordedToday: Boolean(current && (current.start === today || logs[today]?.period === true)),
    length: null, bands: [], phase: null, fraction: null,
  }
  if (!current) return { ...count, reason: 'no-start' }
  if (model.onBirthControl) return { ...count, reason: 'schedule' }
  if (forecast.status === 'too-variable') return { ...count, reason: 'variable' }
  if (!forecast.displayable || forecast.lastStart !== current.start ||
      forecast.cycleLength !== model.cycleLength || !model.lastStart ||
      dateKeyLocal(model.lastStart) !== current.start) return { ...count, reason: 'history' }

  // A predicted start never resets the count. The day continues until a
  // new start is recorded, even if the usual cycle length has passed.
  const length = forecast.cycleLength
  if (current.day > length) return { ...count, reason: 'past-length' }
  const progress = { ...count, length, fraction: (current.day - 0.5) / length }
  if (!model.predictionsReady || forecast.confidence === 'low') return progress

  const bands = phaseBands(model, logs, current)
  return { ...progress, bands, phase: phaseInBands(bands, current.day) }
}
