import test from 'node:test'
import assert from 'node:assert/strict'
import { summarizeDoctorLogs, visitSummaryText } from './doctorSummary.js'
import { DEFAULT_ROUTE_PREFERENCES } from '../lib/routePreferences.js'
import { scoreCheckIn } from './scoring.js'

const now = new Date(2026, 8, 30)
test('the visit preview and copy use the same name and section choices as Route', () => {
  const state = { identity: { name: 'Taylor Example' }, result: { cycleLength: 31 },
    dailyLogs: { '2026-09-29': { pain: 8, symptoms: ['Cramps', 'Mood changes', 'Bloating'] } } }
  const report = (nameMode, sections = {}) => visitSummaryText({
    ...state, routePreferences: { nameMode, exportSections: { ...DEFAULT_ROUTE_PREFERENCES.exportSections, ...sections } },
  }, [{ category: 'Pain', note: 'Sensitive note' }], now)
  assert.match(report('first'), /Prepared for Taylor\n/)
  assert.doesNotMatch(report('first'), /Example/)
  assert.match(report('initials'), /Prepared for T\n/)
  const restricted = report('none', { pain: false, mood: false, cycles: false })
  assert.doesNotMatch(restricted, /Taylor|Example|Prepared for|Cramps|Mood changes|pain|Sensitive note|31 days/i)
  assert.match(restricted, /Bloating/)
  assert.doesNotMatch(report('none', { symptoms: false }), /Bloating/)
})
test('missing pain differs from explicit zero', () => {
  assert.equal(summarizeDoctorLogs({ '2026-09-30': { mood: 'Okay' } }, now).worstPain, null)
  assert.equal(summarizeDoctorLogs({ '2026-09-30': { pain: 0 } }, now).worstPain, 0)
})
test('summary excludes old and future entries and counts impacted days once', () => {
  const result = summarizeDoctorLogs({
    '2026-08-31': { pain: 10, symptoms: ['Old'] },
    '2026-09-01': { pain: 7, impact: ['school', 'sleep'] },
    '2026-09-30': { pain: 0, impact: ['fine'] },
    '2026-10-01': { pain: 10, symptoms: ['Future'] },
  }, now)
  assert.equal(result.worstPain, 7)
  assert.equal(result.impactCount, 1)
  assert.equal(result.totalLogs, 2)
  assert.deepEqual(result.loggedSymptoms, [])
})
test('old flag IDs never establish symptom recurrence', () => {
  const answers = { started: 'Yes', painWorst: 9, painBetween: 5 }
  const result = scoreCheckIn(answers, { observedFullCycleCount: 3, priorTier2Ids: ['PAIN-01'] })
  assert.equal(result.flags[0].confirmed, false)
  assert.equal(result.level, 'Mild')
  assert.equal(scoreCheckIn(answers, { observedFullCycleCount: 2 }).flags.length, 0)
})

test('visit summary groups symptoms under the shared headings', () => {
  const result = summarizeDoctorLogs({
    '2026-09-29': { symptoms: ['Fatigue', 'Nausea'] },
    '2026-09-30': { symptoms: ['Fatigue'] },
  }, now)
  assert.deepEqual(result.symptomClusters, [
    { id: 'mood-energy', label: 'Mood and energy', symptoms: [{ name: 'Fatigue', count: 2 }] },
    { id: 'tummy-other', label: 'Tummy and other', symptoms: [{ name: 'Nausea', count: 1 }] },
  ])
})
