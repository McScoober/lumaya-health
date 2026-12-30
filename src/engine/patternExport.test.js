import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_ROUTE_PREFERENCES } from '../lib/routePreferences.js'
import { visitSummaryText } from './doctorSummary.js'
import { buildPatternExport, patternExportText } from './patternExport.js'
import { buildRouteSummary } from './routeSummary.js'
import { PATTERN_OBSERVATION_META } from './patternInsights.js'
import { evaluateRules } from './rules/evaluate.js'

const now = new Date('2026-12-15T12:00:00')
const identity = { name: 'Avery Example' }
const dailyLogs = {
  '2026-12-14': {
    checkinCompleted: true, pain: 8, vibe: 3, impact: ['school'],
    symptoms: ['Spotting', 'Cramps', 'Backache', 'Fatigue', 'Mood changes', 'Bloating'],
  },
}
const summary = buildRouteSummary({ dailyLogs, now, window: '30',
  periodLogs: { '2026-11-13': { period: true }, '2026-12-13': { period: true, flow: 'heavy' } },
})
const preferences = {
  ...DEFAULT_ROUTE_PREFERENCES,
  personalNote: 'My private note',
  selectedObservations: [...Object.keys(PATTERN_OBSERVATION_META), 'unknown', 'constructor'],
}
const all = preferences.exportSections
const none = Object.fromEntries(Object.keys(all).map(key => [key, false]))

function render(exportSections, includeNote = false) {
  const report = buildPatternExport(summary, identity, { ...preferences, exportSections }, includeNote)
  return [JSON.stringify(report), patternExportText(report)]
}

test('tentative dates do not change screening, visit statistics or report output', () => {
  const recorded = {
    '2026-11-13': { period: true, status: 'confirmed' },
    '2026-12-13': { period: true, status: 'confirmed', flow: 'light' },
  }
  const withSuggestions = { ...recorded,
    '2026-11-14': { period: false, status: 'possible', estimatedFrom: '2026-11-13' },
    '2026-12-14': { period: false, status: 'possible', estimatedFrom: '2026-12-13' },
  }
  function reportFor(periodLogs) {
    const result = evaluateRules({ today: now, dailyLogs, periodLogs })
    const reportSummary = buildRouteSummary({ dailyLogs, periodLogs, result, now, window: 'all' })
    const report = buildPatternExport(reportSummary, identity, DEFAULT_ROUTE_PREFERENCES)
    return { result, reportSummary, report, text: patternExportText(report) }
  }
  const actual = reportFor(withSuggestions)
  assert.deepEqual(actual, reportFor(recorded))
  assert.equal(actual.reportSummary.metrics.bleedingDays, 2)
  assert.equal(actual.reportSummary.loggedDays, 1)
})

test('all sections off with saved topics and a note exposes nothing on either export path', () => {
  const disabled = { ...none, futureSetting: true, pain: 'false' }
  assert.deepEqual(render(disabled), ['null', ''])
  assert.equal(visitSummaryText({ identity, dailyLogs, routePreferences: { ...preferences, exportSections: disabled } }, [], now), '')
})

test('My Body never offers to copy an identifying header without any report content', () => {
  for (const section of ['bleeding', 'mood', 'cycles']) {
    const routePreferences = { ...preferences, exportSections: { ...none, [section]: true } }
    assert.equal(visitSummaryText({ identity, dailyLogs, routePreferences }, [], now), '')
  }
})

test('preview, PDF, share and copy exclude each disabled topic and overlapping observations', () => {
  for (const [section, blocked] of Object.entries({
    pain: /pain|cramps|backache|8\/10/i,
    mood: /mood|fatigue|timing across cycles/i,
    impact: /daily impact|days affected|daily life/i,
    bleeding: /bleeding|spotting|soaked|clots|period|flow|mood timing|timing across cycles/i,
    cycles: /cycles|mood timing|timing across cycles|average marked bleeding length/i,
    symptoms: /cramps|bloating|fatigue|backache|spotting|mood changes/i,
    overview: /logged days out of/i,
  })) {
    for (const output of render({ ...all, [section]: false })) {
      assert.doesNotMatch(output, blocked, section)
      assert.doesNotMatch(output, /private note|unknown|constructor/i)
    }
  }
})

test('individual categories are independent and restoring them preserves selected topics', () => {
  for (const output of render({ ...none, impact: true, symptoms: true })) {
    assert.match(output, /Daily life was affected/)
    assert.match(output, /Bloating/)
    assert.doesNotMatch(output, /pain|mood|bleeding|fatigue|cramps|backache|spotting/i)
  }
  for (const output of render(all)) {
    for (const item of Object.values(PATTERN_OBSERVATION_META)) assert.ok(output.includes(item.title))
    assert.match(output, /Avery/)
    assert.doesNotMatch(output, /Example|private note/)
  }
})

test('a saved personal note requires a separate choice even when every health section is enabled', () => {
  for (const output of render(none, true)) {
    assert.match(output, /My private note/)
    assert.doesNotMatch(output, /Selected for your visit|pain|mood|bleeding|logged days/i)
  }
  const hiddenName = buildPatternExport(summary, identity, { ...preferences, nameMode: 'none' })
  assert.doesNotMatch(patternExportText(hiddenName), /Avery|private note/)
})
