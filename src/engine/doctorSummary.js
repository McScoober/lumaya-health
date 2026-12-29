import { addDays, dateKeyLocal } from './cyclePredictor.js'
import { groupLoggedSymptoms } from '../content/symptomClusters.js'
import { ruleValue } from './rules/config.js'
import { DEFAULT_ROUTE_PREFERENCES, enabledExportSections, exportName, exportSymptoms } from '../lib/routePreferences.js'

// The preview and clipboard share this exact string. Signal notes can
// mention multiple sections, so only include them in a full report.
export function visitSummaryText({ identity, routePreferences, dailyLogs, result }, signals, now = new Date()) {
  const include = enabledExportSections(routePreferences.exportSections)
  if (!Object.keys(include).length) return ''
  const name = exportName(identity, routePreferences.nameMode)
  const summary = summarizeDoctorLogs(dailyLogs, now)
  const days = ruleValue('reports.doctorSummaryWindowDays')
  const start = addDays(now, -(days - 1))
  const lines = [
    include.overview && `${summary.totalLogs} days tracked`,
    include.pain && `High pain (≥${ruleValue('flags.highPainMinimum')}) · ${summary.highPainDays} days`,
    include.impact && `Daily activities affected · ${summary.impactCount} days`,
    include.cycles && result?.cycleLength && `Observed cycle length · ${result.cycleLength} days`,
  ].filter(Boolean)
  for (const group of exportSymptoms(summary.symptomClusters, include)) {
    lines.push('', group.label, ...group.symptoms.map(({ name, count }) =>
      `• ${name} · ${count} ${count === 1 ? 'day' : 'days'}`))
  }
  if (signals.length && Object.keys(DEFAULT_ROUTE_PREFERENCES.exportSections).every(key => include[key])) {
    lines.push('', 'Patterns to discuss', ...signals.map(({ category, note }) => `• ${category} · ${note}`))
  }
  if (!lines.length) return ''
  const header = [
    `Maisie Health · ${days}-day visit summary`,
    name && `Prepared for ${name}`,
    `${start.toLocaleDateString()} – ${now.toLocaleDateString()}`,
  ].filter(Boolean)
  return [...header, ...lines, '', 'Based on your entries. Maisie does not diagnose.'].join('\n')
}

export function summarizeDoctorLogs(dailyLogs = {}, now = new Date()) {
  const end = dateKeyLocal(now)
  const start = dateKeyLocal(addDays(now, -(ruleValue('reports.doctorSummaryWindowDays') - 1)))
  const logs = Object.entries(dailyLogs)
    .filter(([date]) => date >= start && date <= end)
    .map(([, log]) => log)
  const pains = logs.map((log) => log.pain)
    .filter((pain) => typeof pain === 'number' && Number.isFinite(pain) && pain >= 0 && pain <= 10)
  const symptoms = new Map()
  for (const log of logs) {
    for (const symptom of new Set(log.symptoms || [])) {
      symptoms.set(symptom, (symptoms.get(symptom) || 0) + 1)
    }
  }
  const loggedSymptoms = [...symptoms].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  return {
    worstPain: pains.length ? Math.max(...pains) : null,
    highPainDays: pains.filter((pain) => pain >= ruleValue('flags.highPainMinimum')).length,
    painLogCount: pains.length,
    impactLogCount: logs.filter((log) => Array.isArray(log.impact)).length,
    impactCount: logs.filter((log) => (log.impact || []).some((impact) => impact !== 'fine')).length,
    loggedSymptoms,
    symptomClusters: groupLoggedSymptoms(logs),
    hasLoggedSymptoms: loggedSymptoms.length > 0,
    totalLogs: logs.length,
  }
}
