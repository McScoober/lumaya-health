import { addDays, dateKeyLocal, diffDays } from '../engine/cyclePredictor.js'
import { hasLowEnergy, hasSleepAnswer, hasSleepTrouble, hasSymptom } from '../engine/bodySignals.js'
import { ruleValue } from '../engine/rules/config.js'
import { calendarDate } from './calendar.js'
import { ENERGY_OPTIONS, moodFromLog } from './dailyMood.js'
import { FLOW_OPTIONS, trackingModulesFromProfile } from './trackingPreferences.js'

export function patternWindow(mode, today, history, cycleStart) {
  if (mode !== 'cycle') {
    const days = mode === '90' ? 90 : 30
    return { from: dateKeyLocal(addDays(calendarDate(today), 1 - days)), to: today, days }
  }
  if (!history.current) return null
  const cycle = history.intervals.find(row => row.from === cycleStart)
  const from = cycle?.from || history.current.start
  // Calendar ranges are inclusive. The next recorded start belongs to the next cycle.
  const to = cycle ? dateKeyLocal(addDays(calendarDate(cycle.to), -1)) : today
  return { from, to, days: diffDays(calendarDate(to), calendarDate(from)) + 1 }
}

const dayLabel = n => n + (n === 1 ? ' day' : ' days')
const minimum = ruleValue('signals.minimumLabelCheckIns')

function summary(id, entries, groups) {
  const total = entries.length
  if (total === 0) return ''
  const count = entries.filter(entry => entry.highlight).length
  const logged = dayLabel(total) + ' logged'
  if (id === 'skin' && count) return count + (count === 1 ? ' breakout day' : ' breakout days')
  if (id === 'flow' && count) return count + (count === 1 ? ' heavy day' : ' heavy days')
  if (id === 'pain') return count ? 'On ' + count + ' of ' + dayLabel(total) : 'None · ' + dayLabel(total)
  if (total < minimum) return logged
  if (id === 'energy' && count) {
    return entries.some(entry => entry.fatigueOnly)
      ? 'Low or tired · ' + dayLabel(count) : 'Low on ' + count + ' of ' + dayLabel(total)
  }
  if (id === 'sleep' && count) {
    const short = entries.filter(entry => entry.label === 'Under 6 h').length
    if (short === count) return count + (count === 1 ? ' short night' : ' short nights')
    if (short) return 'Short or restless · ' + count
    return count + (count === 1 ? ' restless night' : ' restless nights')
  }
  if (id === 'mood') {
    const majority = groups.find(group => group.count > total / 2)
    if (majority && majority.label !== 'Mood changes' && majority.label !== 'Mixed / not sure') {
      return 'Mostly ' + majority.label.toLowerCase()
    }
  }
  return logged
}

export function recordedFlow(log, period) {
  if ((period?.period ?? log.period) !== true || ['possible', 'not_period'].includes(period?.status)) return
  return FLOW_OPTIONS.find(item => item.value === String(period?.flow || log.flow).toLowerCase())
}

// A day only enters the denominator for a topic when it has an answer for that
// topic. Keep the original value beside the date, including explicit zeros.
export function bodyTopics({ dailyLogs, periodLogs, profile }, range) {
  const modules = trackingModulesFromProfile(profile)
  const topics = [
    ['energy', 'Energy'], ['sleep', 'Sleep'], ['mood', 'Mood'],
    ['skin', 'Skin'], ['pain', 'Pain'], ['flow', 'Flow'],
  ].filter(([id]) => (id !== 'sleep' || modules.sleep) && (id !== 'skin' || modules.skinHair))
  const rows = Object.fromEntries(topics.map(([id]) => [id, []]))
  const keys = new Set([...Object.keys(dailyLogs), ...Object.keys(periodLogs)])
  for (const key of [...keys].sort().reverse()) {
    if (!range || key < range.from || key > range.to) continue
    const log = dailyLogs[key] || {}
    const period = periodLogs[key]
    const energy = ENERGY_OPTIONS.find(item => item.value === log.energy)
    const tired = hasSymptom(log, 'Fatigue')
    if (energy || tired) {
      rows.energy.push({ key, label: energy?.label || 'Fatigue', highlight: hasLowEnergy(log),
        fatigueOnly: tired && (!energy || log.energy > ruleValue('signals.lowEnergyMaximum')),
        detail: [energy?.label, tired && 'Fatigue'].filter(Boolean).join(' · ') })
    }
    if (rows.sleep && (hasSleepAnswer(log) || hasSymptom(log, 'Sleep trouble'))) {
      const trouble = hasSleepTrouble(log)
      const detail = [log.sleepHours && /\d/.test(log.sleepHours) && log.sleepHours + ' h',
        ['Rested', 'Somewhat rested', 'Not rested'].includes(log.rested) && log.rested,
        hasSymptom(log, 'Sleep trouble') && 'Sleep trouble'].filter(Boolean).join(' · ')
      const label = log.sleepHours === 'Under 6' ? 'Under 6 h'
        : hasSymptom(log, 'Sleep trouble') ? 'Sleep trouble'
        : ['Rested', 'Somewhat rested', 'Not rested'].includes(log.rested) ? log.rested : detail
      rows.sleep.push({ key, label, highlight: trouble, detail })
    }
    const mood = moodFromLog(log)
    const changed = hasSymptom(log, 'Mood changes')
    if (mood || changed) {
      rows.mood.push({ key, label: mood?.label || 'Mood changes',
        detail: [mood?.label, changed && 'Mood changes'].filter(Boolean).join(' · ') })
    }
    if (rows.skin && (typeof log.skinBreakout === 'boolean' || hasSymptom(log, 'Skin breakout'))) {
      const breakout = log.skinBreakout === true || hasSymptom(log, 'Skin breakout')
      rows.skin.push({ key, label: breakout ? 'Breakout' : 'No breakout', highlight: breakout })
    }
    if (Number.isInteger(log.pain) && log.pain >= 0 && log.pain <= 10) {
      rows.pain.push({ key, label: log.pain > 0 ? 'Pain' : 'No pain', highlight: log.pain > 0,
        detail: log.pain + '/10' })
    }
    const flow = recordedFlow(log, period)
    if (flow) rows.flow.push({ key, label: flow.label, highlight: flow.value === 'heavy' })
  }
  return topics.map(([id, title]) => {
    const entries = rows[id]
    const counts = new Map()
    for (const { label } of entries) counts.set(label, (counts.get(label) || 0) + 1)
    const groups = [...counts].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count)
    return { id, title, entries, groups, summary: summary(id, entries, groups) }
  })
}
