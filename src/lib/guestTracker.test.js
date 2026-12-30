import test from 'node:test'
import assert from 'node:assert/strict'
import { clearGuestTracker, readGuestTracker, saveGuestTracker } from './guestTracker.js'

function storage() {
  const values = new Map()
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  }
}

test('a failed rewrite keeps the last readable device record', () => {
  const device = storage()
  saveGuestTracker(device, { dailyLogs: { '2026-09-01': { pain: 2 } } })
  device.setItem = () => { throw new Error('Out of space') }
  assert.equal(readGuestTracker(device).dailyLogs['2026-09-01'].pain, 2)
  assert.equal(readGuestTracker(device).dailyLogs['2026-09-01'].pain, 2)
})

test('a guest saves their actual period answers without calendar suggestions', () => {
  const device = storage()
  const actual = {
    '2026-12-29': { period: true, periodStart: true, source: 'onboarding-last' },
    '2027-01-02': { period: false, status: 'not_period' },
  }
  saveGuestTracker(device, { periodLogs: {
    ...actual,
    '2026-12-30': { period: false, status: 'possible', estimatedFrom: '2026-12-29' },
  } })
  assert.deepEqual(readGuestTracker(device).periodLogs, actual)
})

test('guest tracking preferences and existing logs persist together', () => {
  const device = storage()
  const state = {
    accountId: null,
    onboarded: true,
    profile: { trackingModules: { core: true, sleep: false } },
    identity: { name: 'A' },
    dailyLogs: { '2026-10-17': { pain: 4 } },
    notifyPrefs: { reminderTime: '19:45' },
    tipHistory: { 'pain-comfort-01': '2026-10-17' },
    routePreferences: { selectedObservations: ['bleeding-fatigue'], supportChoice: 'unsure', visitNotes: { room: 'Ask about fatigue.' } },
  }
  assert.equal(saveGuestTracker(device, state), true)
  const saved = readGuestTracker(device)
  assert.equal(saved.profile.trackingModules.sleep, false)
  assert.equal(saved.dailyLogs['2026-10-17'].pain, 4)
  assert.equal(saved.notifyPrefs.reminderTime, '19:45')
  assert.equal(saved.tipHistory['pain-comfort-01'], '2026-10-17')
  assert.deepEqual(saved.routePreferences.selectedObservations, ['bleeding-fatigue'])
  assert.equal(saved.routePreferences.supportChoice, 'unsure')
  assert.equal(saved.routePreferences.visitNotes.room, 'Ask about fatigue.')
  clearGuestTracker(device)
  assert.equal(readGuestTracker(device), null)
})

test('guest symptom, movement, and sleep answers survive a device save and reload', () => {
  const device = storage()
  const date = '2026-11-30'
  const state = {
    accountId: null,
    onboarded: true,
    profile: { trackingModules: { core: true, symptoms: true, sleep: true, movement: true } },
    dailyLogs: {
      [date]: {
        checkinCompleted: true,
        symptoms: ['Bloating'],
        movement: 'Light movement',
        rested: 'Somewhat rested',
        energy: 3,
      },
    },
  }

  assert.equal(saveGuestTracker(device, state), true)
  const restored = readGuestTracker(device)
  assert.deepEqual(restored.dailyLogs[date].symptoms, ['Bloating'])
  assert.equal(restored.dailyLogs[date].movement, 'Light movement')
  assert.equal(restored.dailyLogs[date].rested, 'Somewhat rested')
  assert.equal(restored.dailyLogs[date].energy, 3)
})

test('account state is never written into guest storage', () => {
  const device = storage()
  assert.equal(saveGuestTracker(device, { accountId: 'account-id' }), false)
  assert.equal(readGuestTracker(device), null)
})

test('legacy guest and Route storage are migrated once into the v3 snapshot', () => {
  const device = storage()
  device.setItem('maisie.guestTracker.v2', JSON.stringify({
    version: 2,
    onboarded: true,
    profile: {},
    dailyLogs: { '2026-10-01': { pain: 3 } },
  }))
  device.setItem('maisie.routePreferences.v1', JSON.stringify({
    checklist: { summary: true },
    personalNote: 'Bring up pain.',
  }))

  const saved = readGuestTracker(device)
  assert.equal(saved.version, 3)
  assert.equal(saved.dailyLogs['2026-10-01'].painNrs, 6)
  assert.equal(saved.checklists.talkToDoctor.summary, true)
  assert.equal(saved.routePreferences.personalNote, 'Bring up pain.')
  assert.equal(device.getItem('maisie.guestTracker.v2'), null)
  assert.equal(device.getItem('maisie.routePreferences.v1'), null)
  assert.ok(device.getItem('maisie.guestTracker.v3'))
})
