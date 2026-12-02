import test from 'node:test'
import assert from 'node:assert/strict'
import { buildCarePreparationState, buildPatternEvidence, buildRouteSignals } from './patternInsights.js'
import { buildRouteSummary } from './routeSummary.js'
import { evaluateRules } from './rules/index.js'
import {
  careSignalReviewAnswers,
  careSignalReviewDailyLogs,
  careSignalReviewNow,
  careSignalReviewPeriodLogs,
} from './fixtures/careSignalReview.js'

test('seeded ten-day review exposes repeated observations and discussion signals together', () => {
  const result = evaluateRules({
    answers: careSignalReviewAnswers,
    dailyLogs: careSignalReviewDailyLogs,
    periodLogs: careSignalReviewPeriodLogs,
    today: careSignalReviewNow,
  })
  const evidence = buildPatternEvidence(
    careSignalReviewDailyLogs,
    careSignalReviewPeriodLogs,
    careSignalReviewNow,
  )
  const signals = buildRouteSignals(result, evidence)
  const preparation = buildCarePreparationState(result, evidence, signals)
  const summary = buildRouteSummary({
    dailyLogs: careSignalReviewDailyLogs,
    periodLogs: careSignalReviewPeriodLogs,
    result,
    now: careSignalReviewNow,
    window: 'all',
  })

  assert.equal(evidence.checkInCount, 10)
  assert.equal(evidence.fullCycleCount, 3)
  assert.deepEqual(evidence.recurring.map((item) => item.id), ['pain', 'impact', 'fatigue'])
  assert.deepEqual(result.flags.map((flag) => flag.id), ['HMB-01', 'PAIN-01', 'HORM-01'])
  assert.deepEqual(signals.map((signal) => signal.id), ['HMB-01', 'PAIN-01', 'HORM-01'])
  assert.equal(signals.find((signal) => signal.id === 'HORM-01').category, 'Skin and hair changes')
  assert.doesNotMatch(signals.map((signal) => signal.category).join(' '), /signal/i)
  assert.equal(preparation.heading, 'Worth discussing')
  assert.equal(preparation.title, '3 items ready to prepare')
  assert.equal(summary.stage, 'flags')
  assert.deepEqual(summary.flags.map((flag) => flag.id), ['HMB-01', 'PAIN-01', 'HORM-01'])
})

test('urgent physical evidence is detected independently of the repeated-pattern gate', () => {
  const result = evaluateRules({
    answers: {},
    dailyLogs: careSignalReviewDailyLogs,
    periodLogs: {},
    today: careSignalReviewNow,
  })

  assert.equal(result.safety.physical.triggered, true)
  assert.equal(result.safety.physical.reason, 'urgent-bleeding')
  assert.equal(result.safety.physical.active, false)
  assert.equal(result.safety.physical.reviewStatus, 'pending')
})

test('care-signal copy remains descriptive and avoids diagnostic claims', () => {
  const result = evaluateRules({
    answers: careSignalReviewAnswers,
    dailyLogs: careSignalReviewDailyLogs,
    periodLogs: careSignalReviewPeriodLogs,
    today: careSignalReviewNow,
  })
  const evidence = buildPatternEvidence(careSignalReviewDailyLogs, careSignalReviewPeriodLogs, careSignalReviewNow)
  const signals = buildRouteSignals(result, evidence)
  const visibleCopy = [
    ...evidence.recurring.flatMap((item) => [item.title, item.body, item.next, item.visitScript]),
    ...signals.flatMap((item) => [item.label, item.category, item.note, item.basis]),
  ].filter(Boolean).join(' ')

  assert.doesNotMatch(visibleCopy, /you have|diagnos(?:e|is)|risk score/i)
  assert.match(visibleCopy, /logged|saved answers/i)
})
