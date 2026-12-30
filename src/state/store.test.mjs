import test from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { trackerRecords, diffRecords } from '../lib/trackerRecords.js'
import { stateFromSynchronizedPreferences } from './storeMigration.js'
import { readGuestTracker, saveGuestTracker } from '../lib/guestTracker.js'
import { urgentPhysicalSafetyStatus } from '../engine/rules/safety.js'
import { recordedCycleHistory } from '../engine/cycleHistory.js'
import { buildPeriodForecast } from '../engine/periodForecast.js'

const compiled = await build({
  entryPoints: ['src/state/store.jsx'], bundle: true, write: false, format: 'esm', platform: 'node',
  define: { 'import.meta.env': '{}', 'process.env.NODE_ENV': '"production"' },
  plugins: [{ name: 'offline-account-services', setup(builder) {
    builder.onResolve({ filter: /lib\/(supabase|sync)\.js$/ }, (args) => ({ path: args.path, namespace: 'test-services' }))
    builder.onLoad({ filter: /.*/, namespace: 'test-services' }, (args) => ({ contents: args.path.endsWith('/sync.js')
      ? 'export const pullFromSupabase=async()=>null, pushToSupabase=async()=>null, clearSyncCache=()=>{}, loadHistoryPage=async()=>null, loadHistoryRange=async()=>({dailyLogs:{},periodLogs:{}});'
      : 'export const isSupabaseConfigured=false, supabase=null;' }))
  } }],
})
const { reducer, freshState } = await import(`data:text/javascript;base64,${Buffer.from(compiled.outputFiles[0].text).toString('base64')}`)
const { periodStartKeys } = await import('../engine/cyclePredictor.js')

test('a full check-in edit keeps earlier soaking evidence and non-medicine relief', () => {
  const dateKey = '2026-09-11'
  const before = {
    ...freshState(),
    dailyLogs: { [dateKey]: {
      checkinCompleted: true, pain: 6, symptoms: ['Dizziness'], bleedingExperience: 'Soaked protection',
      reliefAttempted: ['Heat', 'Rest'], reliefReceived: 'Helped a little',
    } },
  }
  // The full editor submits the defaults for every visible group, including untouched ones.
  const edit = {
    type: 'LOG_DAILY', dateKey, mood: 'Good', pain: 6, symptoms: ['Dizziness'],
    medicineTaken: null, medicineRelief: '',
    bleeding: { clots: '', flooding: null, productFullness: { light: 0, moderate: 0, full: 0 } },
    clearOptionalFields: ['medicineTaken', 'medicineRelief', 'bleeding', 'bleedingDuration'],
  }
  const updated = reducer(before, edit)
  const log = trackerRecords(updated).dailyLogs[dateKey]
  assert.deepEqual(log.reliefAttempted, ['Heat', 'Rest'])
  assert.equal(log.reliefReceived, 'Helped a little')
  assert.equal(log.bleedingExperience, 'Soaked protection')
  assert.equal(log.bleeding, undefined)
  assert.equal(urgentPhysicalSafetyStatus(updated.dailyLogs, dateKey).reason, 'urgent-bleeding')

  const clots = reducer(updated, { ...edit, bleeding: { ...edit.bleeding, clots: 'Small' } })
  assert.equal(clots.dailyLogs[dateKey].bleedingExperience, 'Soaked protection')
  const corrected = reducer(clots, { ...edit, bleeding: { ...edit.bleeding, flooding: false } })
  assert.equal(corrected.dailyLogs[dateKey].bleedingExperience, undefined)
  assert.equal(corrected.dailyLogs[dateKey].bleeding.flooding, false)
  assert.equal(urgentPhysicalSafetyStatus(corrected.dailyLogs, dateKey).triggered, false)
})

test('unchanged medication answers preserve the original details and corrections keep other relief', () => {
  const dateKey = '2026-09-11'
  const original = { reliefAttempted: ['Heat', 'Pain medicine'], reliefReceived: 'Helped a little' }
  const action = { type: 'LOG_DAILY', dateKey, clearOptionalFields: ['medicineTaken', 'medicineRelief'] }
  const saved = reducer({ ...freshState(), dailyLogs: { [dateKey]: original } },
    { ...action, medicineTaken: true, medicineRelief: 'partial', energy: 2 })
  assert.deepEqual(saved.dailyLogs[dateKey].reliefAttempted, original.reliefAttempted)
  assert.equal(saved.dailyLogs[dateKey].reliefReceived, original.reliefReceived)
  for (const medicineTaken of [false, null]) {
    const changed = reducer(saved, { ...action, medicineTaken, medicineRelief: '' })
    const log = changed.dailyLogs[dateKey]
    assert.deepEqual(log.reliefAttempted, ['Heat'])
    assert.equal(log.reliefReceived, original.reliefReceived)
    assert.equal(log.medicineTaken, medicineTaken ?? undefined)
    assert.equal(log.medicineRelief, undefined)
  }
})

test('explicit No to pain medicine survives edits and is different from clearing the question', () => {
  const dateKey = '2025-06-10'
  const log = { type: 'LOG_DAILY', dateKey, pain: 3, clearOptionalFields: ['medicineTaken', 'medicineRelief'] }
  const yes = reducer(freshState(), { ...log, medicineTaken: true, medicineRelief: 'partial' })
  const no = reducer(yes, { ...log, medicineTaken: false, medicineRelief: '' })
  const edited = reducer(no, { type: 'LOG_DAILY', dateKey, mood: 'Good' })
  assert.equal(trackerRecords(edited).dailyLogs[dateKey].medicineTaken, false)
  assert.equal(edited.dailyLogs[dateKey].medicineRelief, undefined)
  assert.equal(reducer(edited, { ...log, medicineTaken: null }).dailyLogs[dateKey].medicineTaken, undefined)
})

test('a safety response and period entry travel together and the response can be cleared', () => {
  const dateKey = '2025-06-08'
  const action = { type: 'LOG_DAILY', dateKey, safetyConcern: true, clearOptionalFields: ['safetyConcern'] }
  const state = reducer(reducer(freshState(), action), { type: 'UPDATE_PERIOD_STATUS', dateKey, period: true })
  const payload = trackerRecords(state)
  assert.equal(payload.dailyLogs[dateKey].safetyConcern, true)
  assert.equal(payload.periodLogs[dateKey].period, true)
  const cleared = reducer(state, { ...action, safetyConcern: false })
  assert.equal(trackerRecords(cleared).dailyLogs[dateKey].safetyConcern, undefined)
})

test('editing a different month never splits a continuation at a partially loaded boundary', () => {
  const edge = '2025-07-02'
  const previous = { ...freshState(), accountId: 'test', cycles: [{ start_date: '2025-06-29' }],
    periodLogs: { [edge]: { period: true, status: 'continued', periodStart: false } } }
  for (const action of [
    { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-09-01', period: true },
    { type: 'SAVE_PERIOD_DATES', changes: { '2025-09-01': true }, id: 1 },
  ]) {
    const next = reducer(previous, action)
    const delta = diffRecords(trackerRecords(previous), trackerRecords(next))
    assert.equal(delta.periodLogs[edge], undefined)
    assert.deepEqual(periodStartKeys(next.periodLogs), ['2025-09-01'])
    assert.equal(next.answers.prevStart, '2025-06-29')
    const loaded = reducer(next, { type: 'MERGE_HISTORY', periodLogs: { '2025-06-29': { period: true } } })
    assert.deepEqual(periodStartKeys(loaded.periodLogs), ['2025-06-29', '2025-09-01'])
  }
})

test('forecast preferences persist separately from health records and stay with their owner', () => {
  const before = { ...freshState(), periodLogs: { '2026-11-30': { period: true }, '2026-12-06': { period: true } } }
  const payload = { usualCycleLength: 30, excludedForecastCycles: ['2026-11-30/2026-12-06'] }
  const state = reducer(before, { type: 'SET_PROFILE', payload })
  const records = trackerRecords(state)
  assert.deepEqual(Object.keys(diffRecords(trackerRecords(before), records)), ['settings'])
  assert.deepEqual(state.periodLogs, before.periodLogs)
  const { preferences, profile } = records.settings
  const restored = stateFromSynchronizedPreferences(preferences, profile)
  const account = reducer(freshState(), { type: 'HYDRATE', payload: { ...restored, userId: 'a' } })
  const values = new Map()
  const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
  saveGuestTracker(storage, state)
  for (const saved of [account, readGuestTracker(storage)]) {
    assert.equal(saved.profile.usualCycleLength, 30)
    assert.deepEqual(saved.profile.excludedForecastCycles, payload.excludedForecastCycles)
  }
  const other = reducer(account, { type: 'HYDRATE', payload: { userId: 'b' } })
  assert.equal(other.profile.usualCycleLength, undefined)
  assert.equal(other.profile.excludedForecastCycles, undefined)
})

function saveSetup(state, changes) {
  return reducer(state, { type: 'SAVE_CHECKIN', answers: { started: 'Yes', ...state.answers, ...changes } })
}

function suggestedDates(state, start) {
  return Object.entries(state.periodLogs)
    .filter(([, day]) => day.status === 'possible' && day.estimatedFrom === start)
    .map(([key]) => key).sort()
}

test('one setup start immediately suggests four days without adding observations or a new forecast', () => {
  const start = '2026-12-21'
  const state = saveSetup(freshState(), { lastStart: start })
  const possible = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25']
  assert.deepEqual(suggestedDates(state, start), possible)
  for (const key of possible) assert.equal(state.periodLogs[key].period, false)
  assert.equal(state.periodLogs[start].status, 'confirmed')
  assert.deepEqual(Object.keys(trackerRecords(state).periodLogs), [start])
  assert.deepEqual(recordedCycleHistory(state.periodLogs, [], '2026-12-29'),
    { current: { start, day: 9 }, intervals: [] })
  const forecast = buildPeriodForecast({ periodLogs: state.periodLogs })
  assert.equal(forecast.completedPeriodCount, 0)
  assert.deepEqual(forecast.calendarWindows, [])
  for (const periodLogs of [state.periodLogs, trackerRecords(state).periodLogs]) {
    const restored = reducer(freshState(), { type: 'HYDRATE', payload: { ...state, periodLogs } })
    assert.deepEqual(restored.periodLogs, state.periodLogs)
  }
})

test('correcting or forgetting a setup start also clears its old suggestions and stale summary', () => {
  const initial = saveSetup(freshState(), { lastStart: '2025-12-30', flow: 'Heavy', painWorst: 3 })
  const changed = saveSetup({ ...initial, cycles: [{ start_date: '2025-12-30' }] }, { lastStart: '2025-12-20' })
  assert.deepEqual(Object.keys(changed.periodLogs).sort(),
    ['2025-12-20', '2025-12-21', '2025-12-22', '2025-12-23', '2025-12-24'])
  assert.equal(recordedCycleHistory(changed.periodLogs, changed.cycles).current.start, '2025-12-20')
  for (const changes of [{ lastStart: 'unknown' }, { started: 'Not yet' }]) {
    const cleared = saveSetup(changed, { ...changes, prevStart: '2025-11-20', lastEnd: '2025-12-21' })
    assert.deepEqual(cleared.periodLogs, {})
    assert.equal(cleared.answers.lastStart, changes.lastStart)
    assert.equal(cleared.answers.prevStart, undefined)
    assert.equal(cleared.answers.lastEnd, undefined)
    if (changes.started === 'Not yet') {
      assert.equal(cleared.answers.flow, undefined)
      assert.equal(cleared.answers.painWorst, undefined)
    }
    assert.deepEqual(saveSetup(freshState(), changes).periodLogs, {})
  }
})

test('editing an unrelated setup answer keeps older starts, manual flow, and explicit No answers', () => {
  const initial = saveSetup(freshState(), { lastStart: '2026-10-01' })
  const second = reducer(initial, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-10-30', period: true, flow: 'heavy' })
  const latest = reducer(second, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-11-27', period: true })
  const manual = reducer(latest, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-11-29', period: false })
  const edited = saveSetup(manual, { painWorst: 5 })
  assert.equal(edited.periodLogs, manual.periodLogs)
  assert.deepEqual(periodStartKeys(edited.periodLogs), ['2026-10-01', '2026-10-30', '2026-11-27'])
  assert.equal(edited.periodLogs['2026-10-30'].flow, 'heavy')
  assert.equal(saveSetup(edited, { lastStart: '2026-11-29' }), edited)
  assert.equal(edited.periodLogs['2026-11-29'].status, 'not_period')
})

test('legacy No answers and saved starts take precedence over suggestions and stale daily fields', () => {
  const loaded = reducer(freshState(), { type: 'HYDRATE', payload: {
    periodLogs: { '2026-07-01': { period: true, flow: 'heavy' }, '2026-07-03': { period: false } },
    dailyLogs: { '2026-07-01': { periodPromptAnswered: true }, '2026-07-03': { period: true } },
  } })
  assert.deepEqual(loaded.periodLogs, { '2026-07-01': { period: true, flow: 'heavy' }, '2026-07-03': { period: false } })
  assert.equal(saveSetup(loaded, { lastStart: '2026-07-03' }), loaded)
  const summary = reducer(freshState(), { type: 'HYDRATE', payload: {
    periodLogs: { '2026-08-01': { period: true }, '2026-08-03': { period: false, status: 'possible' } },
    cycles: [{ start_date: '2026-08-03' }],
  } })
  assert.deepEqual(suggestedDates(summary, '2026-08-01'), ['2026-08-02'])
  assert.equal(recordedCycleHistory(summary.periodLogs, summary.cycles).current.start, '2026-08-03')
})

test('only completed periods teach duration and edits or exclusions refresh the current suggestions', () => {
  const periodLogs = { '2026-01-01': { period: true }, '2026-05-01': { period: true } }
  for (const month of ['02', '03', '04']) {
    for (let i = 1; i <= 6; i++) periodLogs[`2026-${month}-0${i}`] = { period: true }
    if (month !== '04') periodLogs[`2026-${month}-07`] = { period: false }
  }
  const before = reducer(freshState(), { type: 'HYDRATE', payload: { periodLogs } })
  assert.equal(suggestedDates(before, '2026-05-01').length, 4)
  const after = reducer(before, { type: 'SAVE_PERIOD_DATES', id: 9, changes: { '2026-04-07': false } })
  assert.equal(suggestedDates(after, '2026-05-01').length, 5)
  const excluded = reducer(after, { type: 'SET_PROFILE', payload: { excludedForecastCycles: ['2026-02-01/2026-03-01'] } })
  assert.equal(suggestedDates(excluded, '2026-05-01').length, 4)
  assert.deepEqual(reducer(after, { type: 'UNDO_PERIOD_DATES', id: 9 }).periodLogs, before.periodLogs)
})

test('confirming a suggestion after a gap links only by explicit choice, never filling the gap', () => {
  const initial = saveSetup(freshState(), { lastStart: '2026-02-01' })
  const confirm = { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-02-03', period: true }
  const separate = reducer(initial, confirm)
  assert.deepEqual(periodStartKeys(separate.periodLogs), ['2026-02-01', '2026-02-03'])
  const linked = reducer(initial, { ...confirm, periodChoices: { '2026-02-03': 'same' } })
  assert.deepEqual(periodStartKeys(linked.periodLogs), ['2026-02-01'])
  assert.equal(linked.periodLogs['2026-02-03'].status, 'continued')
  assert.deepEqual(Object.keys(trackerRecords(linked).periodLogs).sort(), ['2026-02-01', '2026-02-03'])
})

test('marking a period automatically derives the first day and backfilling moves it', () => {
  let state = freshState()
  state = reducer(state, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-09-12', period: true })
  state = reducer(state, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-09-13', period: true })
  assert.deepEqual(periodStartKeys(state.periodLogs), ['2026-09-12'])
  state = reducer(state, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-09-11', period: true })
  assert.deepEqual(periodStartKeys(state.periodLogs), ['2026-09-11'])
  state = reducer(state, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-09-11', period: false })
  assert.deepEqual(periodStartKeys(state.periodLogs), ['2026-09-12'])
})
test('answering not-period on an estimated day clears the rest of that generated estimate', () => {
  const historicalRun = Array.from({ length: 6 }, (_, index) => {
    const day = String(index + 1).padStart(2, '0')
    return [`2026-08-${day}`, { period: true, status: 'confirmed' }]
  })
  let state = {
    ...freshState(),
    periodLogs: Object.fromEntries([
      ...historicalRun,
      ['2026-08-20', { period: true, status: 'confirmed' }],
    ]),
  }

  state = reducer(state, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-08-20', period: true })
  assert.deepEqual(
    Object.entries(state.periodLogs)
      .filter(([, log]) => log.status === 'possible' && log.estimatedFrom === '2026-08-20')
      .map(([date]) => date),
    ['2026-08-21', '2026-08-22', '2026-08-23', '2026-08-24'],
  )

  state = reducer(state, {
    type: 'UPDATE_PERIOD_STATUS',
    dateKey: '2026-08-22',
    period: false,
    periodPromptAnswered: true,
  })

  assert.equal(state.periodLogs['2026-08-22'].status, 'not_period')
  assert.equal(Object.values(state.periodLogs).some((log) => log.status === 'possible' && log.estimatedFrom === '2026-08-20'), false)
})
test('hydrating saved data removes a stale estimate split by a not-period answer', () => {
  const historicalRun = Array.from({ length: 6 }, (_, index) => {
    const day = String(index + 1).padStart(2, '0')
    return [`2026-08-${day}`, { period: true, status: 'confirmed' }]
  })
  const periodLogs = Object.fromEntries([
    ...historicalRun,
    ['2026-08-20', { period: true, status: 'confirmed' }],
    ['2026-08-21', { period: false, status: 'possible', source: 'estimated', estimatedFrom: '2026-08-20' }],
    ['2026-08-22', { period: false, status: 'not_period', source: 'manual', periodPromptAnswered: true }],
    ['2026-08-23', { period: false, status: 'possible', source: 'estimated', estimatedFrom: '2026-08-20' }],
  ])

  const state = reducer(freshState(), {
    type: 'HYDRATE',
    payload: { userId: 'account-a', periodLogs },
  })

  assert.equal(Object.values(state.periodLogs).some((log) => log.status === 'possible' && log.estimatedFrom === '2026-08-20'), false)
})
test('hydrating another account never merges the previous account health data', () => {
  const a = { ...freshState(), accountId: 'a', dailyLogs: { '2026-09-11': { pain: 8 } } }
  const b = reducer(a, { type: 'HYDRATE', payload: { userId: 'b', onboarded: true, dailyLogs: {} } })
  assert.equal(b.accountId, 'b')
  assert.deepEqual(b.dailyLogs, {})
})
test('loading an older month merges observations without replacing recent state', () => {
  const before = { ...freshState(), dailyLogs: { '2026-09-30': { pain: 2 } } }
  const after = reducer(before, {
    type: 'MERGE_HISTORY',
    dailyLogs: { '2025-02-10': { pain: 7 } },
    periodLogs: { '2025-02-10': { period: true, status: 'confirmed' } },
  })
  assert.equal(after.dailyLogs['2026-09-30'].pain, 2)
  assert.equal(after.dailyLogs['2025-02-10'].pain, 7)
  assert.equal(after.periodLogs['2025-02-10'].period, true)
})
test('a changed symptom is immediately recalculated by the shared local engine', () => {
  const before = { ...freshState(), result: { authoritative: true, level: 'Clear' } }
  const after = reducer(before, { type: 'LOG_DAILY', dateKey: '2026-09-11', pain: 8 })
  assert.equal(after.result.authority, 'local-rules-engine')
  assert.equal(after.dailyLogs['2026-09-11'].pain, 8)
})
test('a quick mood edit can replace or clear a score without changing other answers', () => {
  const dateKey = '2026-09-11'
  const before = {
    ...freshState(),
    dailyLogs: { [dateKey]: {
      mood: 'Good', vibe: 4, vibeLabel: 'good', pain: 7, energy: 2, symptoms: ['Spotting', 'Cramps'],
    } },
    periodLogs: { [dateKey]: { period: true, flow: 'medium' } },
  }
  const action = { type: 'LOG_DAILY', dateKey, clearOptionalFields: ['mood'] }
  const mixed = reducer(before, { ...action, mood: 'Mixed / not sure', vibeLabel: 'mixed' })
  const log = mixed.dailyLogs[dateKey]
  assert.equal(log.mood, 'Mixed / not sure')
  assert.equal(log.vibeLabel, 'mixed')
  assert.equal('vibe' in log, false)
  assert.equal(log.pain, 7)
  assert.equal(log.energy, 2)
  assert.deepEqual(log.symptoms, ['Spotting', 'Cramps'])
  assert.deepEqual(mixed.periodLogs, before.periodLogs)

  const scored = reducer(mixed, { ...action, mood: 'Meh', vibeLabel: 'meh', vibe: 2 })
  assert.equal(scored.dailyLogs[dateKey].vibe, 2)
  const cleared = reducer(scored, action).dailyLogs[dateKey]
  for (const key of ['vibe', 'vibeLabel', 'mood']) assert.equal(key in cleared, false)
  assert.equal(cleared.energy, 2)
})
test('editing a daily log replaces its answers without removing unrelated fields', () => {
  const before = {
    ...freshState(),
    streak: 4,
    lastCheckinDate: '2026-09-15',
    dailyLogs: {
      '2026-09-11': {
        checkinCompleted: true,
        mood: 'Rough',
        pain: 8,
        symptoms: ['Cramps'],
        period: true,
      },
    },
  }
  const after = reducer(before, {
    type: 'LOG_DAILY',
    dateKey: '2026-09-11',
    mood: 'Good',
    vibe: 4,
    vibeLabel: 'good',
    symptoms: [],
    impact: [],
    clearPain: true,
  })
  assert.equal(after.dailyLogs['2026-09-11'].mood, 'Good')
  assert.equal(after.dailyLogs['2026-09-11'].period, true)
  assert.equal('pain' in after.dailyLogs['2026-09-11'], false)
  assert.deepEqual(after.dailyLogs['2026-09-11'].symptoms, [])
  assert.equal(after.streak, 4)
  assert.equal(after.lastCheckinDate, '2026-09-15')
})
test('optional daily observations can be saved and cleared without changing unrelated fields', () => {
  const dateKey = '2026-09-11'
  let state = {
    ...freshState(),
    dailyLogs: { [dateKey]: { checkinCompleted: true, mood: 'Okay', period: true } },
  }
  state = reducer(state, {
    type: 'LOG_DAILY', dateKey,
    painTiming: 'While bleeding',
    reliefAttempted: ['Heat', 'Rest'],
    reliefReceived: 'Helped a little',
    bleedingExperience: 'Soaked protection',
    bleedingDuration: '2-3 days',
    clearOptionalDetails: true,
  })
  assert.equal(state.dailyLogs[dateKey].painTiming, 'While bleeding')
  assert.deepEqual(state.dailyLogs[dateKey].reliefAttempted, ['Heat', 'Rest'])
  assert.equal(state.dailyLogs[dateKey].reliefReceived, 'Helped a little')
  assert.equal(state.dailyLogs[dateKey].bleedingExperience, 'Soaked protection')
  assert.equal(state.dailyLogs[dateKey].bleedingDuration, '2-3 days')
  assert.equal(state.dailyLogs[dateKey].period, true)

  state = reducer(state, {
    type: 'LOG_DAILY', dateKey,
    painTiming: '', reliefAttempted: [], reliefReceived: '',
    bleedingExperience: '', bleedingDuration: '', clearOptionalDetails: true,
  })
  assert.equal('painTiming' in state.dailyLogs[dateKey], false)
  assert.equal('reliefAttempted' in state.dailyLogs[dateKey], false)
  assert.equal('reliefReceived' in state.dailyLogs[dateKey], false)
  assert.equal('bleedingExperience' in state.dailyLogs[dateKey], false)
  assert.equal('bleedingDuration' in state.dailyLogs[dateKey], false)
  assert.equal(state.dailyLogs[dateKey].period, true)
})

test('daily period status can keep a neutral flow observation', () => {
  const dateKey = '2026-10-22'
  const logged = reducer(freshState(), {
    type: 'UPDATE_PERIOD_STATUS', dateKey, period: true, flow: 'medium', periodPromptAnswered: true,
  })
  assert.equal(logged.periodLogs[dateKey].flow, 'medium')

  const removed = reducer(logged, {
    type: 'UPDATE_PERIOD_STATUS', dateKey, period: false, periodPromptAnswered: true,
  })
  assert.equal('flow' in removed.periodLogs[dateKey], false)
})
test('structured tracking fields and edit metadata are stored without removing older observations', () => {
  const dateKey = '2026-10-20'
  const editedAt = '2026-10-22T14:00:00.000Z'
  const state = reducer({
    ...freshState(),
    dailyLogs: { [dateKey]: { checkinCompleted: true, symptoms: ['Cramps'], reliefAttempted: ['Pain medicine'] } },
  }, {
    type: 'LOG_DAILY', dateKey, editedAt,
    energy: 2, sleepHours: '6-7', rested: 'Not rested', movement: 'Light movement',
    fuel: { meals: 'most', appetite: 'About usual', cravings: ['Salty'], ironFood: true, water: 'Some' },
    bleeding: { productFullness: { light: 1, moderate: 2, full: 0 }, clots: 'Small', flooding: false },
    medicineTaken: true, medicineRelief: 'partial',
    moodItems: { irritable: 3, anxious: 2, hopeless: 1 }, functionalImpact: 'some', safetyConcern: false,
  })
  const log = state.dailyLogs[dateKey]
  assert.equal(log.editedAt, editedAt)
  assert.equal(log.energy, 2)
  assert.equal(log.fuel.ironFood, true)
  assert.equal(log.bleeding.productFullness.moderate, 2)
  assert.equal(log.medicineRelief, 'partial')
  assert.equal(log.moodItems.irritable, 3)
  assert.equal(log.functionalImpact, 'some')
  assert.equal('safetyConcern' in log, false)
  assert.equal('reliefAttempted' in log, false)
  assert.deepEqual(log.symptoms, ['Cramps'])
})

test('editing keeps Bloating, Movement, and rested answers until the user clears them', () => {
  const dateKey = '2026-11-30'
  let state = reducer(freshState(), {
    type: 'LOG_DAILY', dateKey,
    symptoms: ['Bloating'],
    movement: 'Light movement',
    rested: 'Somewhat rested',
    sleepHours: '6-7',
    energy: 3,
    clearOptionalFields: ['energy', 'sleepHours', 'rested', 'movement'],
  })

  assert.deepEqual(state.dailyLogs[dateKey].symptoms, ['Bloating'])
  assert.equal(state.dailyLogs[dateKey].movement, 'Light movement')
  assert.equal(state.dailyLogs[dateKey].rested, 'Somewhat rested')

  state = reducer(state, {
    type: 'LOG_DAILY', dateKey,
    symptoms: ['Bloating'],
    movement: '',
    rested: '',
    sleepHours: '6-7',
    energy: 3,
    clearOptionalFields: ['energy', 'sleepHours', 'rested', 'movement'],
  })

  assert.deepEqual(state.dailyLogs[dateKey].symptoms, ['Bloating'])
  assert.equal('movement' in state.dailyLogs[dateKey], false)
  assert.equal('rested' in state.dailyLogs[dateKey], false)
  assert.equal(state.dailyLogs[dateKey].sleepHours, '6-7')
})

test('tip history is bounded and keeps the latest display date', () => {
  let state = freshState()
  let latestDate = ''
  for (let index = 0; index < 65; index += 1) {
    latestDate = new Date(Date.UTC(2026, 0, index + 1)).toISOString().slice(0, 10)
    state = reducer(state, { type: 'RECORD_TIPS', dateKey: latestDate, ids: [`tip-${index}`] })
  }
  assert.equal(Object.keys(state.tipHistory).length, 60)
  assert.equal(state.tipHistory['tip-64'], latestDate)
})
test('a later period recalculates without treating saved ids as recurrence evidence', () => {
  const before = { ...freshState(), pendingTier2: ['PAIN-01'] }
  const after = reducer(before, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2026-09-11', period: true })
  assert.deepEqual(after.confirmedTier2, [])
  assert.equal(after.result.authority, 'local-rules-engine')
})

test('foundation and Route preference actions update synchronized state structures', () => {
  let state = freshState()
  state = reducer(state, { type: 'SET_TRACKING', payload: { reminderTime: '18:30', modules: { fuel: true } } })
  state = reducer(state, { type: 'SET_NUTRITION', payload: { dietPattern: ['Vegan'], foodTipsEnabled: true } })
  state = reducer(state, { type: 'SET_HISTORY', payload: { consentedAt: '2026-10-22T12:00:00.000Z' } })
  state = reducer(state, { type: 'ADD_PERIODIC_CHECKIN', checkin: { id: 'pc-1', type: 'leaf', date: '2026-10-22', answers: {}, score: null } })
  state = reducer(state, { type: 'SET_CHECKLISTS', payload: { talkToDoctor: { summary: true } } })
  state = reducer(state, { type: 'SET_ROUTE_PREFERENCES', payload: { personalNote: 'Ask about pain.', selectedObservations: ['pain'] } })

  assert.equal(state.version, 3)
  assert.equal(state.tracking.modules.fuel, true)
  assert.equal(state.notifyPrefs.reminderTime, '18:30')
  assert.deepEqual(state.nutrition.dietPattern, ['Vegan'])
  assert.equal(state.history.consentedAt, '2026-10-22T12:00:00.000Z')
  assert.equal(state.periodicCheckins[0].id, 'pc-1')
  assert.equal(state.checklists.talkToDoctor.summary, true)
  assert.equal(state.routePreferences.personalNote, 'Ask about pain.')
  assert.deepEqual(state.routePreferences.selectedObservations, ['pain'])
})

test('health background answers update together and keep birth control context synchronized', () => {
  const before = { ...freshState(), answers: { started: 'Yes', flow: 'Light' }, result: { authoritative: true } }
  const after = reducer(before, {
    type: 'SAVE_HEALTH_BACKGROUND',
    answers: { flow: 'Moderate', birthControl: 'Yes', signs: ['Neither'] },
  })

  assert.equal(after.answers.started, 'Yes')
  assert.equal(after.answers.flow, 'Moderate')
  assert.equal(after.answers.birthControl, 'Yes')
  assert.deepEqual(after.answers.signs, ['Neither'])
  assert.equal(after.profile.onBirthControl, true)
  assert.equal(after.result.authority, 'local-rules-engine')
  assert.equal(after.result.onBirthControl, true)
})

test('optional family history stays in synchronized history state', () => {
  const state = reducer(freshState(), {
    type: 'SET_HISTORY',
    payload: { familyStatus: 'yes', familyText: 'A parent has very heavy periods.' },
  })
  assert.equal(state.history.familyStatus, 'yes')
  assert.equal(state.history.familyText, 'A parent has very heavy periods.')
  assert.equal(state.answers.familyStatus, undefined)
})

test('period date edits join runs across months and Undo restores flow, check-ins and estimates', () => {
  const original = {
    ...freshState(),
    answers: { started: 'Yes', lastStart: '2025-03-02', prevStart: '2025-02-27' },
    periodLogs: {
      '2025-02-27': { period: true, status: 'confirmed', flow: 'light' },
      '2025-02-28': { status: 'possible', estimatedFrom: '2025-02-27', period: false },
      '2025-03-02': { period: true, status: 'confirmed', flow: 'medium' },
      '2025-03-03': { period: true, status: 'confirmed', flow: 'heavy' },
      '2025-03-04': { status: 'possible', estimatedFrom: '2025-03-02', period: false },
    },
    dailyLogs: { '2025-03-03': { mood: 'Good', symptoms: ['Cramps'], pain: 4 } },
  }
  const snapshot = structuredClone(original)
  const saved = reducer(original, { type: 'SAVE_PERIOD_DATES', id: 1, changes: {
    '2025-03-01': true, '2025-02-28': true, '2025-03-03': false,
  } })
  assert.deepEqual(periodStartKeys(saved.periodLogs), ['2025-02-27'])
  assert.equal(saved.periodLogs['2025-03-02'].flow, 'medium')
  assert.equal(saved.periodLogs['2025-03-03'].flow, undefined)
  assert.equal(saved.answers.lastStart, '2025-02-27')
  assert.equal(saved.answers.prevStart, undefined)
  assert.ok(!Object.values(saved.periodLogs).some(day => day.estimatedFrom === '2025-03-02'))
  assert.deepEqual(saved.dailyLogs, snapshot.dailyLogs)
  assert.deepEqual(original, snapshot)
  assert.equal(reducer(saved, { type: 'UNDO_PERIOD_DATES', id: 2 }), saved)
  const restored = reducer(saved, { type: 'UNDO_PERIOD_DATES', id: 1 })
  assert.deepEqual(restored.answers, original.answers)
  assert.deepEqual(restored.periodLogs, original.periodLogs)
  assert.deepEqual(restored.dailyLogs, original.dailyLogs)
  assert.equal(reducer(restored, { type: 'UNDO_PERIOD_DATES', id: 1 }), restored)
})

test('splitting a run recalculates both starts and a later edit invalidates stale Undo', () => {
  const before = { ...freshState(), answers: { started: 'Not yet' } }
  const joined = reducer(before, { type: 'SAVE_PERIOD_DATES', id: 1, changes: {
    '2025-01-30': true, '2025-01-31': true, '2025-02-01': true,
  } })
  assert.equal(joined.answers.started, 'Yes')
  assert.deepEqual(reducer(joined, { type: 'UNDO_PERIOD_DATES', id: 1 }).answers, before.answers)
  const split = reducer(joined, { type: 'SAVE_PERIOD_DATES', id: 2, changes: { '2025-01-31': false } })
  assert.deepEqual(periodStartKeys(split.periodLogs), ['2025-01-30', '2025-02-01'])
  assert.equal(split.periodLogs['2025-01-31'].status, 'not_period')
  const edited = reducer(split, { type: 'UPDATE_PERIOD_STATUS', period: true, dateKey: '2025-01-31' })
  assert.equal(reducer(edited, { type: 'UNDO_PERIOD_DATES', id: 2 }), edited)
})

test('single and calendar saves need no grouping choice and allow correction afterwards', () => {
  const save = dateKey => ({ type: 'UPDATE_PERIOD_STATUS', dateKey, period: true, periodPromptAnswered: true })
  const first = reducer(freshState(), save('2025-01-28'))
  const daily = reducer(first, { ...save('2025-02-06'), source: 'daily-log' })
  assert.deepEqual(periodStartKeys(daily.periodLogs), ['2025-01-28', '2025-02-06'])
  const batch = reducer(daily, { type: 'SAVE_PERIOD_DATES', id: 8,
    changes: { '2025-02-07': true, '2025-02-14': true } })
  assert.deepEqual(periodStartKeys(batch.periodLogs), ['2025-01-28', '2025-02-06', '2025-02-14'])
  assert.equal(batch.periodLogs['2025-02-13']?.period, undefined)
  assert.deepEqual(reducer(batch, { type: 'UNDO_PERIOD_DATES', id: 8 }).periodLogs, daily.periodLogs)
  const linked = reducer(batch, { ...save('2025-02-06'), periodChoices: { '2025-02-06': 'same' } })
  assert.deepEqual(periodStartKeys(linked.periodLogs), ['2025-01-28', '2025-02-14'])
  assert.equal(linked.periodLogs['2025-02-05']?.period, undefined)
})

test('a saved continuation survives edits and reload without resetting the cycle or filling unlogged days', () => {
  const before = reducer(freshState(), { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-01-28', period: true })
  const linked = reducer(before, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-02-06', period: true,
    periodChoices: { '2025-02-06': 'same' }, flow: 'light' })
  const edited = reducer(linked, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-02-06', period: true, flow: 'medium' })
  const loaded = reducer(freshState(), { type: 'HYDRATE', payload: edited })
  assert.equal(loaded.periodLogs['2025-02-06'].status, 'continued')
  assert.equal(loaded.periodLogs['2025-02-06'].flow, 'medium')
  assert.equal(loaded.periodLogs['2025-02-07'], undefined)
  assert.equal(loaded.periodLogs['2025-02-05'], undefined)
  assert.equal(loaded.answers.lastStart, '2025-01-28')
  assert.equal(loaded.result.observedFullCycleCount, 0)
  const separate = reducer(loaded, { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-02-06', period: true,
    periodChoices: { '2025-02-06': 'new' } })
  assert.equal(separate.answers.lastStart, '2025-02-06')
  assert.equal(separate.answers.prevStart, '2025-01-28')
  assert.equal(separate.result.observedFullCycleCount, 1)
})

test('batch continuations group only selected days and Undo restores both starts and provisional days', () => {
  const before = reducer(freshState(), { type: 'UPDATE_PERIOD_STATUS', dateKey: '2025-01-28', period: true })
  const saved = reducer(before, { type: 'SAVE_PERIOD_DATES', id: 7,
    changes: { '2025-02-02': true, '2025-02-03': true, '2025-02-11': true },
    periodChoices: { '2025-02-02': 'same', '2025-02-11': 'new' } })
  assert.deepEqual(periodStartKeys(saved.periodLogs), ['2025-01-28', '2025-02-11'])
  assert.equal(saved.periodLogs['2025-02-02'].status, 'continued')
  assert.equal(saved.periodLogs['2025-02-04'], undefined)
  const restored = reducer(saved, { type: 'UNDO_PERIOD_DATES', id: 7 })
  assert.deepEqual(restored.periodLogs, before.periodLogs)
  assert.deepEqual(restored.answers, before.answers)
})

test('bulk period saves reject invalid or future dates without partial writes', () => {
  const state = freshState()
  for (const bad of ['2999-01-01', '2025-02-30', '2025-01-00', 'bad']) {
    assert.equal(reducer(state, { type: 'SAVE_PERIOD_DATES', id: 1,
      changes: { '2025-01-01': true, [bad]: true } }), state)
  }
})

test('a buffered history read preserves a recent edit and replaces provisional dates with actual records', () => {
  const edited = reducer(freshState(), { type: 'SAVE_PERIOD_DATES', id: 1, changes: {
    '2025-03-01': true, '2025-02-28': false,
  } })
  assert.equal(edited.periodLogs['2025-03-02'].status, 'possible')
  const loaded = reducer(edited, { type: 'MERGE_HISTORY', periodLogs: {
    '2025-02-28': { period: true, status: 'confirmed' },
    '2025-03-02': { period: true, status: 'confirmed', flow: 'light' },
  } })
  assert.equal(loaded.periodLogs['2025-02-28'].status, 'not_period')
  assert.equal(loaded.periodLogs['2025-03-02'].flow, 'light')
  const restored = reducer(loaded, { type: 'UNDO_PERIOD_DATES', id: 1 })
  assert.deepEqual(Object.keys(trackerRecords(restored).periodLogs), ['2025-03-02'])
  assert.equal(restored.periodLogs['2025-03-02'].flow, 'light')
  assert.equal(restored.answers.lastStart, '2025-03-02')
  assert.equal(restored.periodLogs['2025-03-03'].estimatedFrom, '2025-03-02')
})
