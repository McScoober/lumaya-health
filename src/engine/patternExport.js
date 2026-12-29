import { enabledExportSections, exportName, exportSymptoms } from '../lib/routePreferences.js'
import { PATTERN_OBSERVATION_META } from './patternInsights.js'

// Saved visit topics are independent of the user's current sharing choices.
// A new observation stays private until its dependencies are listed here.
const observationSections = new Map([
  ['pain', ['pain']],
  ['impact', ['impact']],
  ['fatigue', ['symptoms', 'mood']],
  ['bleeding-fatigue', ['bleeding', 'symptoms', 'mood']],
  ['mood-timing', ['mood', 'cycles', 'bleeding']],
])

function countBreakdown(items = [], noun = 'day') {
  return items.map((item) => `${item.name}: ${item.count} ${item.count === 1 ? noun : `${noun}s`}`).join(' · ')
}

function clotSummary(details) {
  if (details.largestClot === 'Large') return 'Large clots reported'
  if (details.largestClot === 'Small') return 'Small clots reported'
  if (details.largestClot === 'None') return 'None reported'
  if (details.clotCounts.some((item) => item.name === 'Not sure')) return 'Not sure'
  if (details.clotCounts.some((item) => item.name === 'Prefer not to say')) return 'Not shared'
  return 'Not logged'
}

function durationSummary(details) {
  if (details.longestDuration) return details.longestDuration
  if (details.durationCounts.some((item) => item.name === 'Not sure')) return 'Not sure'
  if (details.durationCounts.some((item) => item.name === 'Prefer not to say')) return 'Not shared'
  return 'Not logged'
}

function floodingSummary(details) {
  if (!details.floodingAnsweredDays) return 'Not logged'
  if (details.floodingDays) return `${details.floodingDays} ${details.floodingDays === 1 ? 'day' : 'days'}`
  if (details.floodingUnknownDays) return 'Not sure'
  if (details.floodingNotSharedDays) return 'Not shared'
  return 'None reported'
}

function dayCount(count) {
  return `${count} ${count === 1 ? 'day' : 'days'}`
}

export function bleedingRows(details) {
  const fullness = details.productFullness
  return [
    { label: 'Flow', value: details.heaviestFlow ? `${details.heaviestFlow} at heaviest` : 'Not logged', detail: countBreakdown(details.flowCounts) },
    { label: 'Lightly full changes', value: details.productLoggedDays ? fullness.light : 'Not logged',
      detail: details.productLoggedDays ? `Across ${dayCount(details.productLoggedDays)} with protection fullness logged` : '' },
    { label: 'About half full changes', value: details.productLoggedDays ? fullness.moderate : 'Not logged' },
    { label: 'Fully soaked changes', value: details.productLoggedDays ? fullness.full : 'Not logged',
      detail: details.fullySoakedDays ? `Logged on ${dayCount(details.fullySoakedDays)}` : '' },
    { label: 'Sudden soak-through', value: floodingSummary(details),
      detail: details.floodingAnsweredDays ? `Answered on ${dayCount(details.floodingAnsweredDays)}` : '' },
    { label: 'Clots', value: clotSummary(details), detail: countBreakdown(details.clotCounts) },
    { label: 'Bleeding length', value: durationSummary(details), detail: countBreakdown(details.durationCounts, 'entry') },
  ]
}

// Neither renderer gets the original health record. Both can only display this selection.
export function buildPatternExport(summary, identity, preferences, includeNote = false) {
  const include = enabledExportSections(preferences.exportSections)
  const note = includeNote && preferences.personalNote?.trim()
  if (!Object.keys(include).length && !note) return null

  const { metrics } = summary
  const sections = []
  if (include.cycles) {
    const rows = [
      { label: 'Completed cycles', value: summary.completedCycles },
      { label: 'Average cycle', value: metrics.averageCycleDays ? dayCount(metrics.averageCycleDays) : 'Not enough data' },
    ]
    if (include.bleeding) rows.push({ label: 'Average marked bleeding length', value: metrics.averagePeriodDays ? dayCount(metrics.averagePeriodDays) : 'Not enough data' })
    sections.push({ title: 'Cycles', rows })
  }
  if (include.bleeding) sections.push({ title: 'Bleeding details', rows: [
    { label: 'Bleeding days', value: metrics.bleedingDays },
    ...bleedingRows(metrics.bleedingDetails),
  ] })
  if (include.pain) sections.push({ title: 'Pain', rows: [
    { label: 'Highest logged', value: metrics.worstPain === null ? 'Not logged' : `${metrics.worstPain}/10` },
    { label: 'Severe pain days', value: metrics.highPainDays },
  ] })
  if (include.impact) sections.push({ title: 'Daily impact', rows: [{ label: 'Days affected', value: metrics.impactDays }] })
  if (include.mood) {
    const rows = [{ label: 'Mood entries', value: metrics.moodLogCount }]
    if (include.cycles && include.bleeding) {
      const { comparedCycles, summary: detail } = metrics.moodPattern
      rows.push({ label: 'Timing across cycles', value: comparedCycles ? `${comparedCycles} compared` : 'Still collecting', detail })
    }
    sections.push({ title: 'Mood', rows })
  }
  if (include.symptoms) {
    const groups = exportSymptoms(metrics.symptomClusters, include).map(cluster => ({
      title: cluster.label,
      rows: cluster.symptoms.map(item => ({ label: item.name, value: dayCount(item.count) })),
    }))
    sections.push({ title: 'Symptoms by area', ...(groups.length ? { groups } : { paragraphs: ['No symptoms included.'] }) })
  }

  const observations = (preferences.selectedObservations || [])
    .filter(id => observationSections.get(id)?.every(key => include[key]))
    .map(id => PATTERN_OBSERVATION_META[id].title)
  if (observations.length) sections.push({ title: 'Selected for your visit', paragraphs: observations })
  if (note) sections.push({ title: 'Personal note', paragraphs: [note] })

  return {
    name: exportName(identity, preferences.nameMode),
    range: summary.windowLabel,
    overview: include.overview ? `${summary.loggedDays} logged days out of ${summary.windowDays}` : '',
    sections,
    disclaimer: 'This summary reflects information entered by the user. It is not medical advice or a diagnosis.',
  }
}

function rowText({ label, value, detail }) {
  return `${label}: ${value}${detail ? ` (${detail})` : ''}`
}

export function patternExportText(report) {
  if (!report) return ''
  const lines = [
    'Maisie Health pattern summary',
    report.name && `Prepared for ${report.name}`,
    [report.range, report.overview].filter(Boolean).join(' · '),
  ].filter(Boolean)
  for (const { title, rows, groups, paragraphs } of report.sections) {
    lines.push('', title)
    if (rows) lines.push(...rows.map(rowText))
    if (groups) for (const group of groups) lines.push(group.title, ...group.rows.map(rowText))
    if (paragraphs) lines.push(...paragraphs)
  }
  return [...lines, '', report.disclaimer].join('\n')
}
