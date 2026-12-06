import test from 'node:test'
import assert from 'node:assert/strict'
import { FOUNDER_TEST_PROFILES, buildFounderTestProfile } from './fixtures/founderTestProfiles.js'
import { buildPatternEvidence, buildRouteSignals } from './patternInsights.js'

const now = new Date('2026-12-06T12:00:00')

function review(id) {
  const profile = buildFounderTestProfile(id, now)
  const evidence = buildPatternEvidence(profile.dailyLogs, profile.periodLogs, now)
  const signals = buildRouteSignals(profile.result, evidence)
  return {
    profile,
    evidence,
    flags: profile.result.flags.map((flag) => flag.id),
    signals: signals.map((signal) => signal.id),
  }
}

test('founder profile registry contains twelve unique fictional profiles', () => {
  assert.equal(FOUNDER_TEST_PROFILES.length, 12)
  assert.equal(new Set(FOUNDER_TEST_PROFILES.map((profile) => profile.id)).size, 12)
})

test('core positive profiles produce the intended descriptive outputs', () => {
  assert.deepEqual(review('priya').flags, ['HMB-01'])
  assert.deepEqual(review('maya').flags, ['HMB-02', 'PAIN-01'])
  assert.deepEqual(review('jess').flags, ['HORM-01', 'OLIG-01'])
  assert.deepEqual(review('chloe').flags, ['STOP-02'])
  assert.deepEqual(review('amara').flags, ['PRIM-01'])

  const aaliyah = review('aaliyah')
  assert.equal(aaliyah.evidence.moodPattern.matchedCycles, 3)
  assert.equal(aaliyah.evidence.moodPattern.repeated, true)
  assert.ok(aaliyah.signals.includes('mood-timing'))
})

test('combined profiles keep their descriptive signals separate', () => {
  const dana = review('dana')
  assert.ok(dana.flags.includes('PAIN-01'))
  assert.equal(dana.evidence.moodPattern.repeated, true)
  assert.ok(dana.signals.includes('mood-timing'))

  const hana = review('hana')
  assert.deepEqual(hana.flags, ['HMB-01', 'HORM-01', 'OLIG-01'])
  assert.equal(hana.evidence.moodPattern.repeated, false)
})

test('negative controls do not create rule flags', () => {
  for (const id of ['emma', 'lily', 'zoe', 'sofia']) {
    assert.deepEqual(review(id).flags, [], `${id} should not have a rule flag`)
  }
  const zoe = review('zoe')
  assert.equal(zoe.evidence.moodPattern.matchedCycles, 1)
  assert.equal(zoe.evidence.moodPattern.repeated, false)
})


test('all founder profiles contain only past or current observations and supported answer values', () => {
  for (const date of ['2026-01-01', '2026-12-06']) {
    const today = new Date(date + 'T12:00:00')
    for (const { id } of FOUNDER_TEST_PROFILES) {
      const profile = buildFounderTestProfile(id, today)
      for (const group of ['dailyLogs', 'periodLogs']) {
        for (const key of Object.keys(profile[group])) {
          assert.match(key, /^\d{4}-\d{2}-\d{2}$/)
          assert.ok(key <= date, id + ' contains a future ' + group + ' entry')
        }
      }
      for (const key of ['lastStart', 'prevStart', 'lastEnd']) {
        if (profile.answers[key]) assert.ok(profile.answers[key] <= date, id + ' has a future answer')
      }
      assert.ok(['Yes, completely', 'Somewhat', 'Not really', 'I don’t take them'].includes(profile.answers.relievers))
      assert.ok(['Exercise intensely 5+ days/wk', 'Limit eating or count calories', 'Both', 'Neither'].includes(profile.answers.lifestyle))
      for (const log of Object.values(profile.dailyLogs)) {
        assert.equal('period' in log, false, 'Period observations belong in periodLogs')
        if (log.medicineTaken !== undefined) assert.equal(typeof log.medicineTaken, 'boolean')
        if (log.medicineRelief) assert.ok(['full', 'partial', 'none'].includes(log.medicineRelief))
        if (log.fuel) assert.equal(typeof log.fuel, 'object')
        for (const impact of log.impact || []) assert.ok(['school','activity','plans','sleep','fine'].includes(impact))
        assert.ok(!(log.symptoms || []).includes('Hair growth'))
      }
    }
  }
})
