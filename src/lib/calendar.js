import { dateKeyLocal, diffDays } from '../engine/cyclePredictor.js'
import { phaseInBands } from '../engine/cyclePosition.js'
import { hasDailyAnswers } from './dailyLogConfirmation.js'

export const calendarDate = key => new Date(`${key}T12:00:00`)
export const monthStart = (date, delta = 0) => new Date(date.getFullYear(), date.getMonth() + delta, 1)

// Browsing only needs a four-digit year. Forecasts mark dates, never limit navigation.
export function calendarMonthBounds(current, editing) {
  return {
    earliest: new Date(1000, 0, 1),
    latest: editing ? monthStart(current) : new Date(9999, 11, 1),
  }
}

export function dayInMonth(key, month) {
  const last = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()
  return dateKeyLocal(new Date(month.getFullYear(), month.getMonth(), Math.min(last, calendarDate(key).getDate())))
}

// A future month is a planning view. Start on its first marked date,
// including when the estimate began at the end of the previous month.
export function monthSelection(key, month, today, forecast, state = { periodLogs: {}, dailyLogs: {} }) {
  if (month > monthStart(calendarDate(today))) {
    const next = monthStart(month, 1)
    for (const date = new Date(month); date < next; date.setDate(date.getDate() + 1)) {
      const cell = calendarCell(dateKeyLocal(date), today, state, forecast)
      if (cell.possible || cell.predicted) return cell.key
    }
  }
  return dayInMonth(key, month)
}

export function calendarCell(key, today, state, forecast) {
  const log = state.dailyLogs[key]
  const entry = state.periodLogs[key]
  const recorded = entry?.period === true || (entry?.period === undefined && log?.period === true)
  const future = key > today
  // A suggested continuation is neither a confirmed day nor a new start.
  const possible = !recorded && entry?.status === 'possible'
  const estimatedFrom = possible && entry.estimatedFrom < key &&
    dateKeyLocal(calendarDate(entry.estimatedFrom)) === entry.estimatedFrom ? entry.estimatedFrom : null
  const date = new Date(`${key}T00:00:00`)
  const window = !recorded && !possible && key >= today && forecast.calendarWindows?.find(
    item => date >= item.earliestStart && date <= item.latestStart)
  const predicted = Boolean(window)
  const estimateNumber = predicted ? window.number : null
  return { key, date, log, recorded, future, possible, estimatedFrom, predicted, estimateNumber, logged: hasDailyAnswers(log),
    flow: entry?.flow || log?.flow, isToday: key === today }
}

// Count from the start that actually preceded this date. Never run today's
// model backwards over a different cycle or invent a future period start.
export function selectedPosition(cell, history, current) {
  if (cell.isToday) return cell.possible ? { ...current, possible: true } : current
  const interval = history.intervals.find(({ from, to }) => from <= cell.key && cell.key < to)
  const inCurrent = current.start && cell.key >= current.start
  const start = interval?.from || (inCurrent ? current.start : null)
  const day = start ? diffDays(cell.date, calendarDate(start)) + 1 : null
  const length = interval?.days || (inCurrent && current.length && day <= current.length ? current.length : null)
  // We can count a tentative day from a known start without a cycle-length model.
  if (cell.future && ((!length && !cell.possible) || cell.predicted)) {
    return { start: null, day: null, length: null, phase: null, fraction: null, bands: [],
      recordedToday: false, reason: cell.predicted ? 'possible-start' : 'no-estimate' }
  }
  const bands = inCurrent && length ? current.bands : []
  return {
    start, day, length, bands, possible: cell.possible, phase: cell.future ? phaseInBands(bands, day) : null,
    recordedToday: !cell.future && cell.recorded,
    fraction: length ? (day - 0.5) / length : null,
    reason: !start ? 'no-start' : interval || current.reason === 'past-length' ? undefined : current.reason,
    historical: Boolean(interval),
  }
}

export function swipeDirection(dx, dy) {
  return Math.abs(dx) >= 45 && Math.abs(dx) > Math.abs(dy) * 1.6 ? (dx < 0 ? 1 : -1) : 0
}
