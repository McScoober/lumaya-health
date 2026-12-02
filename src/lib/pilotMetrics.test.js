import test from 'node:test'
import assert from 'node:assert/strict'
import {
  readPilotConsent,
  readPilotUsagePreference,
  savePilotConsent,
  savePilotUsagePreference,
} from './pilotMetrics.js'

function withWindow(storage, run) {
  const previous = globalThis.window
  const events = []
  globalThis.window = {
    localStorage: storage,
    dispatchEvent: (event) => events.push(event.type),
  }
  try {
    run(events)
  } finally {
    if (previous === undefined) delete globalThis.window
    else globalThis.window = previous
  }
}

test('pilot consent defaults to undecided and off', () => {
  withWindow({ getItem: () => null }, () => {
    assert.deepEqual(readPilotConsent('user-1'), { decided: false, usage: false, feedback: false, contact: false })
  })
})

test('combined pilot usage defaults on and can be turned off', () => {
  const values = new Map()
  withWindow({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }, (events) => {
    assert.deepEqual(readPilotUsagePreference(), { enabled: true, acknowledged: false })
    assert.deepEqual(savePilotUsagePreference(false), { enabled: false, acknowledged: true })
    assert.deepEqual(readPilotUsagePreference(), { enabled: false, acknowledged: true })
    assert.deepEqual(events, ['maisie:pilot-usage-changed'])
  })
})

test('pilot choices persist separately and notify the app', () => {
  const values = new Map()
  withWindow({
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
  }, (events) => {
    assert.deepEqual(savePilotConsent({ usage: true, feedback: false, contact: true }, 'user-1'), {
      decided: true, usage: true, feedback: false, contact: true,
    })
    assert.deepEqual(readPilotConsent('user-1'), { decided: true, usage: true, feedback: false, contact: true })
    assert.deepEqual(readPilotConsent('user-2'), { decided: false, usage: false, feedback: false, contact: false })
    assert.deepEqual(events, ['maisie:pilot-consent-changed'])
  })
})

test('invalid or unavailable consent storage fails closed', () => {
  withWindow({ getItem: () => '{bad json' }, () => {
    assert.deepEqual(readPilotConsent('user-1'), { decided: false, usage: false, feedback: false, contact: false })
  })
  withWindow({ setItem: () => { throw new Error('storage disabled') } }, () => {
    assert.deepEqual(savePilotConsent({ usage: true, feedback: true, contact: true }, 'user-1'), {
      decided: false, usage: false, feedback: false, contact: false,
    })
  })
})
