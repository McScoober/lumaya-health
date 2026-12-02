import { buildCareSignalReviewScenario } from '../engine/fixtures/careSignalReview.js'
import { saveGuestTracker } from './guestTracker.js'

export function buildCareSignalQaState(today = new Date()) {
  const scenario = buildCareSignalReviewScenario(today)

  return {
    accountId: null,
    onboarded: true,
    step: 'complete',
    identity: {
      name: 'QA review',
      email: '',
      ageBand: '16',
      isMinor: true,
      privacyAckAt: new Date().toISOString(),
    },
    profile: {
      trackingModules: {
        core: true,
        symptoms: true,
        sleep: true,
        skinHair: true,
        food: false,
        movement: true,
        painRelief: true,
        bleedingDetail: true,
        moodPms: true,
      },
    },
    answers: scenario.answers,
    dailyLogs: scenario.dailyLogs,
    periodLogs: scenario.periodLogs,
    notifyPrefs: { periodCheckin: true, phaseTips: true, reminderTime: '20:30' },
  }
}

export function applyDevelopmentQaSeed(location, history, storage, today = new Date()) {
  if (!location || !history || !storage) return false
  const url = new URL(location.href)
  if (url.searchParams.get('qa') !== 'care-signals') return false

  saveGuestTracker(storage, buildCareSignalQaState(today))
  url.pathname = '/home'
  url.searchParams.delete('qa')
  url.searchParams.set('qaLoaded', 'care-signals')
  history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`)
  return true
}
