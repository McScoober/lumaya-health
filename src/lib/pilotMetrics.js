import { features } from '../config/features.js'
import { getCurrentUserId, supabase } from './supabase.js'

const CONSENT_KEY_PREFIX = 'maisie.pilot-consent.v2'
const AGGREGATE_USAGE_KEY = 'maisie.pilot-usage.v1'
const DAILY_ACTIVE_KEY = 'maisie.pilot-daily-active.v1'
const PENDING_METRICS_KEY = 'maisie.pilot-pending-metrics.v1'
export const PILOT_SETTINGS_EVENT = 'maisie:open-pilot-settings'
let lastSyncedConsent = ''
let lastSyncedUserId = null

const METRICS = new Set([
  'onboarding_started', 'onboarding_completed',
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

export function readPilotUsagePreference(storage = globalThis.window?.localStorage) {
  if (!storage) return { enabled: true, acknowledged: false }
  try {
    const value = JSON.parse(storage.getItem(AGGREGATE_USAGE_KEY) || 'null')
    if (!value) return { enabled: true, acknowledged: false }
    return {
      enabled: value.enabled !== false,
      acknowledged: value.acknowledged === true,
    }
  } catch {
    return { enabled: true, acknowledged: false }
  }
}

export function savePilotUsagePreference(enabled, acknowledged = true, storage = globalThis.window?.localStorage) {
  const value = { enabled: enabled !== false, acknowledged: acknowledged === true }
  if (!storage) return value
  try {
    storage.setItem(AGGREGATE_USAGE_KEY, JSON.stringify(value))
    globalThis.window?.dispatchEvent?.(new Event('maisie:pilot-usage-changed'))
  } catch {
    return readPilotUsagePreference(storage)
  }
  return value
}

function readPendingMetrics(storage = globalThis.window?.localStorage) {
  if (!storage) return {}
  try {
    const value = JSON.parse(storage.getItem(PENDING_METRICS_KEY) || '{}')
    return value && typeof value === 'object' ? value : {}
  } catch {
    return {}
  }
}

function queuePilotMetric(metric, storage = globalThis.window?.localStorage) {
  if (!storage) return
  try {
    const pending = readPendingMetrics(storage)
    pending[metric] = Math.min(100, Math.max(0, Number(pending[metric]) || 0) + 1)
    storage.setItem(PENDING_METRICS_KEY, JSON.stringify(pending))
  } catch {
    // Measurement must never interrupt onboarding.
  }
}

function savePendingMetrics(pending, storage = globalThis.window?.localStorage) {
  if (!storage) return false
  try {
    const remaining = Object.fromEntries(
      Object.entries(pending).filter(([, total]) => Number(total) > 0),
    )
    if (Object.keys(remaining).length === 0) storage.removeItem(PENDING_METRICS_KEY)
    else storage.setItem(PENDING_METRICS_KEY, JSON.stringify(remaining))
    return true
  } catch {
    return false
  }
}

export async function flushPendingPilotMetrics(storage = globalThis.window?.localStorage) {
  if (!storage) return false
  const preference = readPilotUsagePreference(storage)
  const pending = readPendingMetrics(storage)
  if (!preference.acknowledged) return false
  if (!preference.enabled) return savePendingMetrics({}, storage)

  let saved = true
  for (const [metric, total] of Object.entries(pending)) {
    if (!METRICS.has(metric) || metric.startsWith('feedback_')) {
      delete pending[metric]
      savePendingMetrics(pending, storage)
      continue
    }
    for (let count = 0; count < Math.min(100, Number(total) || 0); count += 1) {
      if (!(await recordPilotMetric(metric))) {
        saved = false
        break
      }
      pending[metric] = Math.max(0, (Number(pending[metric]) || 0) - 1)
      savePendingMetrics(pending, storage)
    }
  }
  return saved
}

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
  if (!features.pilotMode || !METRICS.has(metric)) return
  const feedbackMetric = metric.startsWith('feedback_')
  const usagePreference = readPilotUsagePreference()

  if (!feedbackMetric && !usagePreference.acknowledged) {
    queuePilotMetric(metric)
    return true
  }
  if (!feedbackMetric && !usagePreference.enabled) return false
  if (!supabase) return false

  try {
    let accountId = getCurrentUserId()
    if (!accountId) {
      const { data: sessionData } = await supabase.auth.getSession()
      accountId = sessionData?.session?.user?.id || null
    }
    const consent = readPilotConsent(accountId)

    if (feedbackMetric && !consent.feedback) return false
    if (feedbackMetric || consent.usage) {
      if (!(await syncPilotConsent(consent))) return false
      const { error } = await supabase.rpc('record_pilot_metric', { metric_key: metric })
      return !error
    }

    const { error } = await supabase.rpc('record_pilot_aggregate_metric', { metric_key: metric })
    return !error
  } catch {
    // Pilot measurement is optional and must never interrupt app use.
    return false
  }
}

export function startDailyPilotTracking() {
  if (!features.pilotMode || typeof document === 'undefined') return () => {}
  const recordIfVisible = async () => {
    if (document.visibilityState !== 'visible') return
    const today = new Date().toISOString().slice(0, 10)
    try {
      if (window.localStorage.getItem(DAILY_ACTIVE_KEY) === today) return
    } catch {
      // Continue without device-level de-duplication when storage is unavailable.
    }
    if (!(await recordPilotMetric('daily_active'))) return
    try {
      window.localStorage.setItem(DAILY_ACTIVE_KEY, today)
    } catch {
      // The combined metric was still recorded successfully.
    }
  }
  void recordIfVisible()
  document.addEventListener('visibilitychange', recordIfVisible)
  return () => document.removeEventListener('visibilitychange', recordIfVisible)
}
