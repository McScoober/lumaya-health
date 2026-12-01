import { features } from '../config/features.js'
import { getCurrentUserId, supabase } from './supabase.js'

const CONSENT_KEY_PREFIX = 'maisie.pilot-consent.v2'
export const PILOT_SETTINGS_EVENT = 'maisie:open-pilot-settings'
let lastSyncedConsent = ''
let lastSyncedUserId = null

const METRICS = new Set([
  'daily_active',
  'checkin_started', 'checkin_completed',
  'save_succeeded', 'save_failed', 'sync_recovered',
  'tool_reset_opened', 'tool_reset_completed',
  'tool_focus_opened', 'tool_focus_completed',
  'tool_wind_down_opened', 'tool_wind_down_completed',
  'tool_move_opened', 'tool_move_completed',
  ...['reset', 'focus', 'wind_down', 'move'].flatMap((tool) => [
    `feedback_${tool}_helpful`, `feedback_${tool}_not_today`,
    `feedback_${tool}_confusing`, `feedback_${tool}_broken`,
  ]),
])

function consentKey(accountId) {
  return accountId ? `${CONSENT_KEY_PREFIX}.${accountId}` : null
}

export function readPilotConsent(accountId = getCurrentUserId()) {
  if (typeof window === 'undefined') return { decided: false, usage: false, feedback: false, contact: false }
  const key = consentKey(accountId)
  if (!key) return { decided: false, usage: false, feedback: false, contact: false }
  try {
    const value = JSON.parse(window.localStorage.getItem(key) || 'null')
    return {
      decided: value?.decided === true,
      usage: value?.usage === true,
      feedback: value?.feedback === true,
      contact: value?.contact === true,
    }
  } catch {
    return { decided: false, usage: false, feedback: false, contact: false }
  }
}

export function savePilotConsent({ usage, feedback, contact }, accountId = getCurrentUserId() || lastSyncedUserId) {
  const value = {
    decided: true,
    usage: usage === true,
    feedback: feedback === true,
    contact: contact === true,
  }
  const key = consentKey(accountId)
  if (!key) return { decided: false, usage: false, feedback: false, contact: false }
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    return { decided: false, usage: false, feedback: false, contact: false }
  }
  lastSyncedConsent = ''
  window.dispatchEvent(new Event('maisie:pilot-consent-changed'))
  return value
}

export async function syncPilotConsent(consent = readPilotConsent()) {
  if (!features.pilotMode || !consent.decided || !supabase) return false
  try {
    const { data: sessionData } = await supabase.auth.getSession()
    const userId = sessionData?.session?.user?.id
    if (!userId) return false
    const signature = `${userId}:${consent.usage}:${consent.feedback}:${consent.contact}`
    if (signature === lastSyncedConsent) return true
    const { error } = await supabase.rpc('set_pilot_preferences', {
      activity_sharing: consent.usage,
      feedback_sharing: consent.feedback,
      contact_permission: consent.contact,
    })
    if (error) return false
    lastSyncedConsent = signature
    lastSyncedUserId = userId
    return true
  } catch {
    return false
  }
}

export async function recordPilotMetric(metric) {
  if (!features.pilotMode || !METRICS.has(metric) || !supabase) return
  const consent = readPilotConsent()
  const feedbackMetric = metric.startsWith('feedback_')
  if (!(feedbackMetric ? consent.feedback : consent.usage)) return

  try {
    if (!(await syncPilotConsent(consent))) return
    await supabase.rpc('record_pilot_metric', { metric_key: metric })
  } catch {
    // Pilot measurement is optional and must never interrupt app use.
  }
}

export function startDailyPilotTracking() {
  if (!features.pilotMode || typeof document === 'undefined') return () => {}
  const recordIfVisible = () => {
    if (document.visibilityState === 'visible') void recordPilotMetric('daily_active')
  }
  recordIfVisible()
  document.addEventListener('visibilitychange', recordIfVisible)
  return () => document.removeEventListener('visibilitychange', recordIfVisible)
}
