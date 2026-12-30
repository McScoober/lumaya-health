// In-memory tracker state. Signed-in observations are saved through authenticated RPCs.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react'
import { addDays, buildCycleModel, dateKeyLocal, periodStartKeys } from '../engine/cyclePredictor.js'
import { applyPeriodLinks } from '../engine/periodLinks.js'
import { buildPeriodForecast, isConfirmedNonPeriodDay } from '../engine/periodForecast.js'
import { recordedCycleHistory } from '../engine/cycleHistory.js'
import { cyclePosition } from '../engine/cyclePosition.js'
import { isSupabaseConfigured, supabase } from '../lib/supabase.js'
import { pullFromSupabase, pushToSupabase, clearSyncCache, loadHistoryPage, loadHistoryRange } from '../lib/sync.js'
import { clearLegacyHealthStorage, trackerRecords } from '../lib/trackerRecords.js'
import { currentSyncStatus } from '../lib/saveStatus.js'
import { clearSignupDraft, readSignupDraft } from '../lib/signupDraft.js'
import { bufferedMonthRange, monthCacheKey } from '../lib/historyWindow.js'
import { recordPilotMetric } from '../lib/pilotMetrics.js'
import { ageBandFromBirthDate, ageBandFromBirthMonthYear } from '../lib/age.js'
import { birthControlContext, withBirthControlCompatibility } from '../data/questions.js'
import { evaluateRules, ruleValue, serverRuleVersionStatus } from '../engine/rules/index.js'
import { clearGuestTracker, readGuestTracker, saveGuestTracker } from '../lib/guestTracker.js'
import { clearLegacyRoutePreferences, hasLegacyRoutePreferences, readRoutePreferences } from '../lib/routePreferences.js'
import {
  accountStateFromGuest,
  DEFAULT_CHECKLISTS_V3,
  DEFAULT_HISTORY_V3,
  DEFAULT_NUTRITION_V3,
  DEFAULT_TRACKING_V3,
  medicineFromLog,
  migrateStoreV3,
  STORE_VERSION,
} from './storeMigration.js'

function uid() {
  // Opaque internal user id (UUID-ish). Not derived from name/email.
  if (crypto?.randomUUID) return crypto.randomUUID()
  return 'u-' + Math.random().toString(36).slice(2) + Date.now().toString(36)
}

const DEFAULT_NOTIFY_PREFS = { periodCheckin: true, phaseTips: true, reminderTime: '20:30' }

// ---- default state ----------------------------------------
export function freshState() {
  const userId = uid()
  return {
    version: STORE_VERSION,
    userId,
    accountId: null,
    onboarded: false,
    step: 'welcome', // onboarding pointer

    // IDENTITY schema (locked-down in production)
    identity: {
      name: '',
      email: '',
      ageBand: null, // '13'..'17' | '18+'
      birthMonth: null,
      birthDay: null,
      birthYear: null,
      isMinor: false,
      consentedAt: null,
      privacyAckAt: null,
      parentEmail: '',
      // Parent / support dashboard
      dashboardActive: false,
      transparencyMode: 'full', // full | flags | digest
      supportContact: null, // { name, email } for 18+
    },

    // HEALTH schema (keyed by userId, no PII)
    profile: {
      studentAthlete: null,
      sleep: null,
      sport: '',
      onBirthControl: false,
      menarcheDate: null,
      periodProduct: null,
      goals: [],
    },
    tracking: { modules: { ...DEFAULT_TRACKING_V3.modules }, reminderTime: DEFAULT_TRACKING_V3.reminderTime },
    nutrition: { dietPattern: [...DEFAULT_NUTRITION_V3.dietPattern], foodTipsEnabled: DEFAULT_NUTRITION_V3.foodTipsEnabled },
    history: {
      conditions: [...DEFAULT_HISTORY_V3.conditions],
      family: [...DEFAULT_HISTORY_V3.family],
      familyStatus: DEFAULT_HISTORY_V3.familyStatus,
      familyText: DEFAULT_HISTORY_V3.familyText,
      medications: [...DEFAULT_HISTORY_V3.medications],
      consentedAt: null,
      shareInExport: { ...DEFAULT_HISTORY_V3.shareInExport },
    },
    periodicCheckins: [],
    checklists: { talkToDoctor: { ...DEFAULT_CHECKLISTS_V3.talkToDoctor } },
    routePreferences: {
      selectedQuestions: [], selectedObservations: [], personalNote: '', nameMode: 'first',
      exportSections: { overview: true, cycles: true, bleeding: true, pain: true, impact: true, mood: true, symptoms: true },
      privacyWarningSeen: false, lastExportedAt: null,
    },
    answers: {},
    result: null, // last scoring result
    pendingTier2: [], // stored Tier 2 rule ids awaiting confirmation (8.4)
    confirmedTier2: [],
    progressiveQIndex: 0, // how many deferred check-in Qs have been answered
    dailyLogs: {}, // 'YYYY-MM-DD' -> completed daily check-ins
    periodLogs: {}, // 'YYYY-MM-DD' -> period-only tracking
    cycles: [], // compact server-derived cycle summaries
    streak: 0,
    lastCheckinDate: null,
    messages: [], // inbox
    advisorRequests: [],
    checkinHistory: [], // [{ date, level }]
    notifyPrefs: { ...DEFAULT_NOTIFY_PREFS },
    tipHistory: {},
  }
}

function parseCheckinDate(value) {
  if (!value || value === 'unknown') return null
  const date = new Date(`${value}T00:00:00`)
  return Number.isNaN(date.getTime()) ? null : date
}

// Suggestions are derived, never evidence. Rebuild them from the final saved
// days so changing a start, a duration sample, or a link leaves no stale dates.
function withPossiblePeriodDays(periodLogs, { profile, cycles = [] }) {
  const next = Object.fromEntries(Object.entries(periodLogs).filter(([, day]) => day && day.status !== 'possible'))
  const starts = periodStartKeys(next)
  if (!starts.length) return next
  // A saved start in unloaded history must never be covered by a suggestion.
  const additionalStartDates = cycles.map(cycle => cycle.start_date).filter(key => key && !next[key])
  const boundaries = new Set([...starts, ...additionalStartDates])
  // Use the same completed, contiguous periods and exclusions as My Body.
  const { periodLength } = buildPeriodForecast({
    periodLogs: next, additionalStartDates, excludedForecastCycles: profile?.excludedForecastCycles,
  })
  const length = periodLength == null ? ruleValue('cycle.defaultPeriodDays') : Math.max(
    ruleValue('cycle.estimatedPeriodMinimumDays'),
    Math.min(ruleValue('cycle.estimatedPeriodMaximumDays'), Math.round(periodLength)),
  )
  for (const start of starts) {
    const date = parseCheckinDate(start)
    if (!date) continue
    const candidates = []
    for (let i = 1; i < length; i++) {
      const key = dateKeyLocal(addDays(date, i))
      if (boundaries.has(key)) break
      if (isConfirmedNonPeriodDay(next[key])) {
        candidates.length = 0
        break
      }
      if (!next[key]) candidates.push(key)
    }
    for (const key of candidates) {
      const previous = periodLogs[key]
      next[key] = previous?.status === 'possible' && previous.estimatedFrom === start && previous.period === false
        ? previous
        : { period: false, periodStart: false, status: 'possible', source: 'estimated', estimatedFrom: start }
    }
  }
  return next
}

// Quick setup asks for one start. Other dates (including older setup entries)
// belong to the calendar and must survive edits to the questionnaire.
function saveSetupPeriod(state, answers) {
  const notStarted = answers.started === 'Not yet'
  const start = notStarted ? undefined : answers.lastStart
  const previous = state.answers.lastStart
  if (notStarted) {
    for (const key of ['lastStart', 'lastEnd', 'prevStart', 'flow', 'painWorst']) delete answers[key]
  } else if (start === 'unknown' || start !== previous) {
    delete answers.lastEnd
    delete answers.prevStart
  }
  const unchanged = { periodLogs: state.periodLogs, cycles: state.cycles }
  if (start === previous) return unchanged
  const known = start && start !== 'unknown'
  const date = parseCheckinDate(start)
  if (known && (!date || dateKeyLocal(date) !== start || start > dateKeyLocal() ||
      isConfirmedNonPeriodDay(state.periodLogs[start]))) {
    return null
  }

  const logs = { ...state.periodLogs }
  let cycles = state.cycles
  if (logs[previous]?.source === 'onboarding-last') {
    delete logs[previous]
    // An older server summary must not bring the corrected start back.
    cycles = cycles.filter(cycle => cycle.start_date !== previous)
  }
  if (known && logs[start]?.period !== true) {
    const { estimatedFrom, ...entry } = logs[start] || {}
    logs[start] = { ...entry, period: true, periodStart: true, status: 'confirmed', source: 'onboarding-last' }
  }
  const periodLogs = withPossiblePeriodDays(applyPeriodLinks(state.periodLogs, logs), { profile: state.profile, cycles })
  const history = recordedCycleHistory(periodLogs, cycles)
  if (history.current) {
    answers.started = 'Yes'
    answers.lastStart = history.current.start
    answers.prevStart = history.intervals.at(-1)?.from
  }
  return { periodLogs, cycles }
}

function updatedPeriodEntry(prev, { dateKey, period, flow, editedAt, source = 'manual', periodPromptAnswered }) {
  const entry = { ...prev }
  if (period !== undefined) {
    delete entry.estimatedFrom
    Object.assign(entry, { period, source, status: period ? 'confirmed' : 'not_period' })
    if (!period) entry.periodStart = false
  }
  if (periodPromptAnswered !== undefined) entry.periodPromptAnswered = periodPromptAnswered
  if (period && flow) entry.flow = flow
  if (period === false || flow === '') delete entry.flow
  if (editedAt || Object.keys(prev).length || dateKey !== dateKeyLocal()) {
    entry.editedAt = editedAt || new Date().toISOString()
  }
  return entry
}

// Rebuild estimates once for the final runs. A removed day can split one
// period in two, and a new day can join runs on opposite sides of a month.
function editPeriodLogs(state, edits, choices) {
  const previous = state.periodLogs
  const logs = { ...previous }
  for (const edit of edits) {
    logs[edit.dateKey] = updatedPeriodEntry(previous[edit.dateKey] || {}, edit)
  }
  const linked = applyPeriodLinks(previous, logs, choices)
  return withPossiblePeriodDays(linked, state)
}

function normalizeFlagId(id) {
  return id
}

function extractPeriodLogsFromDailyLogs(dailyLogs = {}) {
  return Object.fromEntries(
    Object.entries(dailyLogs)
      .filter(([, log]) => log?.period !== undefined || log?.periodStart !== undefined || log?.periodPromptAnswered !== undefined)
      .map(([key, log]) => [
        key,
        {
          ...(log.period !== undefined ? { period: log.period } : {}),
          ...(log.periodStart !== undefined ? { periodStart: log.periodStart } : {}),
          ...(log.periodPromptAnswered !== undefined ? { periodPromptAnswered: log.periodPromptAnswered } : {}),
          ...(log.source ? { source: log.source } : {}),
        },
      ]),
  )
}

function stripPeriodFieldsFromDailyLogs(dailyLogs = {}) {
  return Object.fromEntries(
    Object.entries(dailyLogs).flatMap(([key, log]) => {
      const { period, periodStart, periodPromptAnswered, source, ...dailyLog } = log
      return Object.keys(dailyLog).length > 0 ? [[key, dailyLog]] : []
    }),
  )
}

function normalizeResult(result) {
  if (!result) return result
  return {
    ...result,
    flags: (result.flags || []).map((flag) => ({ ...flag, id: normalizeFlagId(flag.id) })),
    pendingTier2: (result.pendingTier2 || []).map(normalizeFlagId),
  }
}

function evaluateStateRules({ answers = {}, dailyLogs = {}, periodLogs = {} }) {
  return evaluateRules({ answers, dailyLogs, periodLogs })
}

function normalizeSavedHealth(payload = {}) {
  const migrated = migrateStoreV3(payload)
  const answers = migrated.answers || {}
  const {
    theme: _savedTheme,
    themeChoice: _savedThemeChoice,
    cycleNickname: _savedCycleNickname,
    ...profile
  } = migrated.profile || {}
  const dailyLogs = stripPeriodFieldsFromDailyLogs(migrated.dailyLogs || {})
  const recorded = { ...migrated.periodLogs }
  for (const [key, day] of Object.entries(extractPeriodLogsFromDailyLogs(migrated.dailyLogs || {}))) {
    if (!recorded[key] || recorded[key].status === 'possible') recorded[key] = day
  }
  const periodLogs = withPossiblePeriodDays(recorded, migrated)

  const savedResult = normalizeResult(payload.result)
  const result = serverRuleVersionStatus(savedResult) === 'current'
    ? savedResult
    : evaluateStateRules({ answers, dailyLogs, periodLogs })
  return {
    ...migrated,
    profile,
    notifyPrefs: { ...DEFAULT_NOTIFY_PREFS, ...(payload.notifyPrefs || {}) },
    tipHistory: payload.tipHistory || {},
    result,
    dailyLogs,
    periodLogs,
    pendingTier2: (payload.pendingTier2 || []).map(normalizeFlagId),
    confirmedTier2: (payload.confirmedTier2 || []).map(normalizeFlagId),
  }
}

// ---- reducer ----------------------------------------------
export function reducer(state, action) {
  switch (action.type) {
    case 'HYDRATE':
      return { ...freshState(), ...normalizeSavedHealth(action.payload), accountId: action.payload.userId }

    case 'MERGE_HISTORY': {
      // Neighbouring months overlap. A delayed read must not
      // overwrite edits made while the previous month was on screen.
      const dailyLogs = { ...action.dailyLogs, ...state.dailyLogs }
      let periodLogs = { ...state.periodLogs }
      const periodUndo = state.periodUndo && { ...state.periodUndo, before: { ...state.periodUndo.before }, refresh: true }
      for (const [key, entry] of Object.entries(action.periodLogs || {})) {
        if (periodLogs[key] && periodLogs[key].status !== 'possible') continue
        periodLogs[key] = entry
        // Undo must not erase a real day fetched in place of a suggestion.
        if (periodUndo) delete periodUndo.before[key]
      }
      periodLogs = withPossiblePeriodDays(periodLogs, state)
      return {
        ...state,
        dailyLogs,
        periodLogs,
        periodUndo,
        result: evaluateStateRules({ answers: state.answers, dailyLogs, periodLogs }),
      }
    }

    case 'SET_AUTH_USER':
      return {
        ...state,
        userId: action.userId || state.userId,
        accountId: action.userId,
        identity: {
          ...state.identity,
          ...(action.email ? { email: action.email } : {}),
        },
      }

    case 'SERVER_RESULT':
      if (serverRuleVersionStatus(action.result) === 'current') {
        return { ...state, result: normalizeResult(action.result) }
      }
      return {
        ...state,
        result: {
          ...evaluateStateRules(state),
          staleServerRuleVersion: action.result?.ruleVersion || null,
        },
      }

    case 'SET_STEP':
      return { ...state, step: action.step }

    case 'SET_AGE': {
      const band = action.band
      const isMinor = band !== '18+'
      return {
        ...state,
        identity: { ...state.identity, ageBand: band, isMinor },
        answers: { ...state.answers, age: band },
      }
    }

    case 'SET_BIRTH_MONTH_YEAR': {
      const birthMonth = Number(action.birthMonth)
      const birthDay = action.birthDay ? Number(action.birthDay) : null
      const birthYear = Number(action.birthYear)
      const ageBand = birthDay
        ? ageBandFromBirthDate(birthMonth, birthDay, birthYear)
        : ageBandFromBirthMonthYear(birthMonth, birthYear)
      if (!ageBand) return state
      return {
        ...state,
        identity: {
          ...state.identity,
          birthMonth,
          birthDay,
          birthYear,
          ageBand,
          isMinor: ageBand !== '18+',
        },
        answers: { ...state.answers, age: ageBand },
      }
    }

    case 'SET_CONSENT':
      return {
        ...state,
        identity: {
          ...state.identity,
          ...(action.payload || {}),
          consentedAt: state.identity.consentedAt,
          privacyAckAt: new Date().toISOString(),
        },
      }

    case 'SET_PROFILE': {
      const {
        theme: _theme,
        themeChoice: _themeChoice,
        cycleNickname: _cycleNickname,
        ...payload
      } = action.payload || {}
      const savedModules = payload.trackingModules
      const modules = savedModules ? {
        ...state.tracking.modules,
        core: true,
        symptoms: savedModules.symptoms ?? state.tracking.modules.symptoms,
        sleep: savedModules.sleep ?? state.tracking.modules.sleep,
        skin: savedModules.skinHair ?? savedModules.skin ?? state.tracking.modules.skin,
        fuel: savedModules.food ?? savedModules.fuel ?? state.tracking.modules.fuel,
        movement: savedModules.movement ?? state.tracking.modules.movement,
        painRelief: savedModules.painRelief ?? state.tracking.modules.painRelief,
        bleedingDetail: savedModules.bleedingDetail ?? state.tracking.modules.bleedingDetail,
        moodPms: savedModules.moodPms ?? state.tracking.modules.moodPms,
        labs: savedModules.labs ?? state.tracking.modules.labs,
      } : state.tracking.modules
      const foodTipsEnabled = payload.hideFoodContent !== undefined
        ? payload.hideFoodContent !== true
        : state.nutrition.foodTipsEnabled
      const periodProductLabels = {
        Pads: 'pads', Tampons: 'tampons', Cup: 'cup', 'Period underwear': 'period-underwear', 'A mix': 'mix',
      }
      const periodProduct = payload.periodProducts
        ? periodProductLabels[payload.periodProducts[0]] || null
        : state.profile.periodProduct
      return {
        ...state,
        profile: { ...state.profile, ...payload, periodProduct },
        ...('excludedForecastCycles' in payload && Object.values(state.periodLogs).some(day => day.status === 'possible') && {
          periodLogs: withPossiblePeriodDays(state.periodLogs, { profile: payload, cycles: state.cycles }),
        }),
        tracking: { ...state.tracking, modules },
        nutrition: {
          ...state.nutrition,
          ...(payload.dietPreferences ? { dietPattern: payload.dietPreferences } : {}),
          foodTipsEnabled,
        },
      }
    }

    case 'SET_IDENTITY':
      return { ...state, identity: { ...state.identity, ...action.payload } }

    case 'SAVE_CHECKIN': {
      const answers = withBirthControlCompatibility({ ...state.answers, ...action.answers })
      const setup = saveSetupPeriod(state, answers)
      if (!setup) return state
      const birthControl = birthControlContext(answers)
      const onBC = birthControl.affectsCycleInterpretation
      const { periodLogs, cycles } = setup
      const result = evaluateStateRules({ answers, dailyLogs: state.dailyLogs, periodLogs })
      const history = state.checkinHistory
      return {
        ...state,
        answers,
        profile: { ...state.profile, onBirthControl: onBC },
        result,
        periodLogs,
        cycles,
        periodUndo: null,
        pendingTier2: [],
        checkinHistory: history,
        onboarded: true,
        step: 'result',
      }
    }

    case 'ANSWER_PROGRESSIVE': {
      // Saves a single deferred onboarding answer and advances the progress index.
      const updatedAnswers = withBirthControlCompatibility({ ...state.answers, [action.key]: action.value })
      const birthControl = birthControlContext(updatedAnswers)
      const onBC = birthControl.affectsCycleInterpretation
      const updatedResult = evaluateStateRules({
        answers: updatedAnswers,
        dailyLogs: state.dailyLogs,
        periodLogs: state.periodLogs,
      })
      return {
        ...state,
        answers: updatedAnswers,
        profile: { ...state.profile, onBirthControl: onBC },
        result: updatedResult,
        progressiveQIndex: state.progressiveQIndex + 1,
      }
    }

    case 'SAVE_HEALTH_BACKGROUND': {
      const updatedAnswers = withBirthControlCompatibility({ ...state.answers, ...action.answers })
      const birthControl = birthControlContext(updatedAnswers)
      const onBC = birthControl.affectsCycleInterpretation
      return {
        ...state,
        answers: updatedAnswers,
        profile: { ...state.profile, onBirthControl: onBC },
        result: evaluateStateRules({
          answers: updatedAnswers,
          dailyLogs: state.dailyLogs,
          periodLogs: state.periodLogs,
        }),
        progressiveQIndex: Object.values(updatedAnswers).filter((value) =>
          Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && value !== '',
        ).length,
      }
    }

    case 'LOG_DAILY': {
      const {
        dateKey, mood, vibe, vibeLabel, symptoms, pain, impact, clearPain,
        painTiming, reliefAttempted, reliefReceived, bleedingExperience, bleedingDuration,
        energy, sleepHours, rested, movement, fuel, bleeding, medicineTaken, medicineRelief,
        moodItems, functionalImpact, safetyConcern,
        editedAt,
        clearOptionalDetails, clearOptionalFields = [],
      } = action
      const prev = state.dailyLogs[dateKey] || {}
      const wasLogged = prev.checkinCompleted === true ||
        prev.mood !== undefined ||
        prev.vibe !== undefined ||
        prev.symptoms !== undefined ||
        prev.pain !== undefined ||
        prev.impact !== undefined
      const savedEditedAt = editedAt || (wasLogged || dateKey !== dateKeyLocal() ? new Date().toISOString() : undefined)
      const updatedLog = {
        ...prev,
        checkinCompleted: true,
        ...(mood !== undefined ? { mood } : {}),
        ...(vibe !== undefined ? { vibe } : {}),
        ...(vibeLabel !== undefined ? { vibeLabel } : {}),
        ...(symptoms !== undefined ? { symptoms } : {}),
        ...(pain !== undefined ? { pain } : {}),
        ...(impact !== undefined ? { impact } : {}),
        ...(painTiming ? { painTiming } : {}),
        ...(reliefAttempted?.length ? { reliefAttempted } : {}),
        ...(reliefReceived ? { reliefReceived } : {}),
        ...(bleedingExperience ? { bleedingExperience } : {}),
        ...(bleedingDuration ? { bleedingDuration } : {}),
        ...(energy !== undefined ? { energy } : {}),
        ...(sleepHours ? { sleepHours } : {}),
        ...(rested ? { rested } : {}),
        ...(movement ? { movement } : {}),
        ...(fuel ? { fuel } : {}),
        ...(bleeding ? { bleeding } : {}),
        ...(medicineTaken !== undefined ? { medicineTaken } : {}),
        ...(medicineRelief ? { medicineRelief } : {}),
        ...(moodItems && Object.keys(moodItems).length ? { moodItems } : {}),
        ...(functionalImpact ? { functionalImpact } : {}),
        ...(safetyConcern !== undefined ? { safetyConcern } : {}),
        ...(savedEditedAt ? { editedAt: savedEditedAt } : {}),
      }
      if (clearPain) delete updatedLog.pain
      const fieldsToClear = new Set(clearOptionalDetails
        ? ['painTiming', 'reliefAttempted', 'reliefReceived', 'bleedingExperience', 'bleedingDuration']
        : clearOptionalFields)
      // Replacing a scored mood with Mixed must also remove its old score.
      if (fieldsToClear.has('mood')) {
        if (mood === undefined) delete updatedLog.mood
        if (vibe === undefined) delete updatedLog.vibe
        if (vibeLabel === undefined) delete updatedLog.vibeLabel
      }
      if (fieldsToClear.has('painTiming') && !painTiming) delete updatedLog.painTiming
      if (fieldsToClear.has('reliefAttempted') && !reliefAttempted?.length) delete updatedLog.reliefAttempted
      if (fieldsToClear.has('reliefReceived') && (
        !reliefReceived || !reliefAttempted?.some((option) => !['Nothing yet', 'Not sure', 'Prefer not to say'].includes(option))
      )) {
        delete updatedLog.reliefReceived
      }
      if (fieldsToClear.has('bleedingExperience') && !bleedingExperience) delete updatedLog.bleedingExperience
      if (fieldsToClear.has('bleedingDuration') && !bleedingDuration) delete updatedLog.bleedingDuration
      for (const field of ['energy', 'sleepHours', 'rested', 'movement', 'fuel', 'bleeding', 'medicineTaken', 'medicineRelief', 'moodItems', 'functionalImpact', 'safetyConcern']) {
        if (!fieldsToClear.has(field)) continue
        const value = { energy, sleepHours, rested, movement, fuel, bleeding, medicineTaken, medicineRelief, moodItems, functionalImpact, safetyConcern }[field]
        const emptyObject = value && typeof value === 'object' && !Array.isArray(value) && Object.values(value).every((item) => (
          item === '' || item === null || item === undefined ||
          (typeof item === 'object' && Object.values(item).every((nested) => !nested))
        ))
        if (value === '' || value === null || value === undefined || emptyObject) delete updatedLog[field]
      }
      // A full edit includes untouched answers and empty defaults. Only retire
      // the older medicine answer on a correction, keeping other ways of coping.
      if (Array.isArray(prev.reliefAttempted) && (medicineTaken !== undefined || medicineRelief !== undefined)) {
        const saved = medicineFromLog(prev)
        if ((medicineTaken !== undefined && medicineTaken !== saved.medicineTaken) ||
          (medicineRelief !== undefined && medicineRelief !== saved.medicineRelief)) {
          const otherRelief = prev.reliefAttempted.filter(item =>
            item !== 'Pain medicine' && !(medicineTaken && item === 'Nothing yet'))
          if (otherRelief.length) updatedLog.reliefAttempted = otherRelief
          else {
            delete updatedLog.reliefAttempted
            delete updatedLog.reliefReceived
          }
        }
      }
      if (medicineTaken === false || medicineTaken === null) delete updatedLog.medicineRelief
      if (safetyConcern === false) delete updatedLog.safetyConcern
      // Product counts and clots do not replace an earlier soaking answer.
      if (bleeding?.flooding !== undefined && bleeding.flooding !== (prev.bleeding?.flooding ?? null)) {
        delete updatedLog.bleedingExperience
      }
      const dailyLogs = {
        ...state.dailyLogs,
        [dateKey]: updatedLog,
      }

      // streak: consecutive days with any completed check-in
      let streak = state.streak
      let lastCheckinDate = state.lastCheckinDate
      if (!wasLogged && state.lastCheckinDate !== dateKey) {
        const yesterday = dateKeyLocal(new Date(Date.now() - 86400000))
        streak = state.lastCheckinDate === yesterday ? state.streak + 1 : 1
        lastCheckinDate = dateKey
      }

      let next = {
        ...state,
        dailyLogs,
        streak,
        lastCheckinDate,
        result: evaluateStateRules({ answers: state.answers, dailyLogs, periodLogs: state.periodLogs }),
      }

      return next
    }

    case 'SAVE_PERIOD_DATES':
    case 'UPDATE_PERIOD_STATUS': {
      const batch = action.type === 'SAVE_PERIOD_DATES'
      const edits = batch ? Object.entries(action.changes).map(([dateKey, period]) => ({
        dateKey, period, periodPromptAnswered: true, editedAt: action.editedAt,
      })) : [action]
      const today = dateKeyLocal()
      if (batch && (!edits.length || edits.some(({ dateKey, period }) =>
        !/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || dateKey > today ||
        dateKeyLocal(parseCheckinDate(dateKey)) !== dateKey || typeof period !== 'boolean'))) return state

      const periodLogs = editPeriodLogs(state, edits, action.periodChoices)
      if (!batch && action.period === undefined) return { ...state, periodLogs, periodUndo: null }
      // Account summaries cover older starts whose daily rows aren't loaded.
      const history = recordedCycleHistory(periodLogs, state.cycles, today)
      const answers = { ...state.answers,
        lastStart: history.current?.start,
        prevStart: history.intervals.at(-1)?.from }
      if (answers.started === 'Not yet' && edits.some(edit => edit.period)) answers.started = 'Yes'

      let periodUndo = null
      if (batch) {
        // An in-memory patch only. Daily check-ins and other profile fields
        // stay out of Undo and the patch never enters trackerRecords.
        const before = {}
        const changed = new Set([...Object.keys(state.periodLogs), ...Object.keys(periodLogs)])
        for (const key of changed) {
          if (state.periodLogs[key] !== periodLogs[key]) before[key] = state.periodLogs[key]
        }
        const priorAnswers = {}
        for (const key of ['started', 'lastStart', 'prevStart']) {
          if (key in state.answers) priorAnswers[key] = state.answers[key]
        }
        periodUndo = { id: action.id, before, priorAnswers,
          confirmedTier2: state.confirmedTier2, pendingTier2: state.pendingTier2 }
      }
      return { ...state, answers, periodLogs, periodUndo, confirmedTier2: [], pendingTier2: [],
        result: evaluateStateRules({ answers, dailyLogs: state.dailyLogs, periodLogs }) }
    }

    case 'UNDO_PERIOD_DATES': {
      const undo = state.periodUndo
      if (!undo || undo.id !== action.id) return state
      let periodLogs = { ...state.periodLogs }
      for (const [key, entry] of Object.entries(undo.before)) {
        if (entry === undefined) delete periodLogs[key]
        else periodLogs[key] = entry
      }
      const { priorAnswers, confirmedTier2, pendingTier2 } = undo
      const answers = { ...state.answers }
      for (const key of ['started', 'lastStart', 'prevStart']) {
        if (key in priorAnswers) answers[key] = priorAnswers[key]
        else delete answers[key]
      }
      if (undo.refresh) {
        periodLogs = withPossiblePeriodDays(periodLogs, state)
        const history = recordedCycleHistory(periodLogs, state.cycles)
        if (history.current) {
          answers.started = 'Yes'
          answers.lastStart = history.current.start
          answers.prevStart = history.intervals.at(-1)?.from
        }
      }
      return { ...state, periodLogs, answers, confirmedTier2, pendingTier2, periodUndo: null,
        result: evaluateStateRules({ answers, dailyLogs: state.dailyLogs, periodLogs }) }
    }

    case 'ADD_MESSAGE':
      return { ...state, messages: [action.message, ...state.messages] }

    case 'MARK_MESSAGES_READ':
      return { ...state, messages: state.messages.map((m) => ({ ...m, read: true })) }

    case 'CONNECT_ADVISOR': {
      const req = {
        id: uid(),
        at: new Date().toISOString(),
        level: state.result?.level,
        flagIds: (state.result?.flags || []).map((f) => f.id),
        status: 'submitted',
      }
      return { ...state, advisorRequests: [req, ...state.advisorRequests] }
    }

    case 'SET_TRANSPARENCY':
      return { ...state, identity: { ...state.identity, transparencyMode: action.mode } }

    case 'ACTIVATE_DASHBOARD':
      return { ...state, identity: { ...state.identity, dashboardActive: true, parentEmail: action.email ?? state.identity.parentEmail } }

    case 'DEACTIVATE_DASHBOARD':
      return { ...state, identity: { ...state.identity, dashboardActive: false } }

    case 'INVITE_SUPPORT':
      return { ...state, identity: { ...state.identity, supportContact: action.contact, dashboardActive: true } }

    case 'REVOKE_SUPPORT':
      return { ...state, identity: { ...state.identity, supportContact: null, dashboardActive: false } }

    case 'SET_NOTIFY':
      return {
        ...state,
        notifyPrefs: { ...state.notifyPrefs, ...action.payload },
        tracking: action.payload.reminderTime
          ? { ...state.tracking, reminderTime: action.payload.reminderTime }
          : state.tracking,
      }

    case 'SET_TRACKING': {
      const tracking = { ...state.tracking, ...action.payload, modules: { ...state.tracking.modules, ...(action.payload.modules || {}), core: true } }
      return {
        ...state,
        tracking,
        profile: {
          ...state.profile,
          trackingModules: {
            ...state.profile.trackingModules,
            core: true,
            symptoms: tracking.modules.symptoms,
            sleep: tracking.modules.sleep,
            skinHair: tracking.modules.skin,
            food: tracking.modules.fuel,
            movement: tracking.modules.movement,
            painRelief: tracking.modules.painRelief,
            bleedingDetail: tracking.modules.bleedingDetail,
            moodPms: tracking.modules.moodPms,
          },
          foodModule: tracking.modules.fuel,
        },
        notifyPrefs: action.payload.reminderTime
          ? { ...state.notifyPrefs, reminderTime: action.payload.reminderTime }
          : state.notifyPrefs,
      }
    }

    case 'SET_NUTRITION': {
      const nutrition = { ...state.nutrition, ...action.payload }
      return {
        ...state,
        nutrition,
        profile: {
          ...state.profile,
          dietPreferences: nutrition.dietPattern,
          hideFoodContent: nutrition.foodTipsEnabled === false,
        },
      }
    }

    case 'SET_HISTORY':
      return { ...state, history: { ...state.history, ...action.payload } }

    case 'ADD_PERIODIC_CHECKIN':
      return { ...state, periodicCheckins: [...state.periodicCheckins.filter((item) => item.id !== action.checkin.id), action.checkin] }

    case 'SET_ROUTE_PREFERENCES':
      return { ...state, routePreferences: { ...state.routePreferences, ...action.payload } }

    case 'SET_CHECKLISTS':
      return { ...state, checklists: { ...state.checklists, ...action.payload } }

    case 'RECORD_TIPS': {
      const ids = [...new Set(action.ids || [])].filter(Boolean)
      if (!action.dateKey || ids.length === 0) return state
      const entries = Object.entries({
        ...state.tipHistory,
        ...Object.fromEntries(ids.map((id) => [id, action.dateKey])),
      }).sort(([, left], [, right]) => right.localeCompare(left)).slice(0, 60)
      return { ...state, tipHistory: Object.fromEntries(entries) }
    }

    case 'RESET':
      return freshState()

    default:
      return state
  }
}

// Health history is held in memory. Authentication has its own SDK session store.
function isSupportOnlyRoute() {
  return typeof window !== 'undefined' && (
    window.location.pathname === '/parent' ||
    window.location.hash.startsWith('#/parent') ||
    window.location.href.includes('next=%2Fparent')
  )
}

const StoreCtx = createContext(null)

function initialState() {
  const base = freshState()
  if (typeof window === 'undefined') return base
  const saved = readGuestTracker(window.localStorage)
  return saved
    ? { ...base, ...normalizeSavedHealth(saved), accountId: null }
    : { ...base, ...normalizeSavedHealth(migrateStoreV3(base, { routePreferences: readRoutePreferences(window.localStorage) })) }
}

// A check-in can stay open overnight or resume after the phone sleeps.
function useLocalDay() {
  const [day, setDay] = useState(() => dateKeyLocal())
  useEffect(() => {
    let timer
    function refresh() {
      clearTimeout(timer)
      const now = new Date()
      setDay(dateKeyLocal(now))
      timer = setTimeout(refresh, addDays(now, 1).getTime() - now.getTime() + 50)
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [])
  return day
}

export function StoreProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const todayKey = useLocalDay()
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured)
  const [accountError, setAccountError] = useState('')
  const [saveAttempt, setSaveAttempt] = useState({ state: 'idle' })
  const [syncRetryNonce, setSyncRetryNonce] = useState(0)
  const [historyStatus, setHistoryStatus] = useState({ key: null, error: '' })
  const stateRef = useRef(state)
  stateRef.current = state
  const epoch = useRef(0)
  const readyAccount = useRef(null)
  const initializing = useRef(null)
  const saveQueue = useRef(Promise.resolve())
  const syncRetryTimer = useRef(null)
  const syncRetryAttempts = useRef(0)
  const syncFailureEpisode = useRef(false)
  const loadedHistoryMonths = useRef(new Set())
  const historyRequests = useRef(new Map())

  useEffect(() => {
    // Old data is test data; explicitly excluded from the fresh-table rollout.
    clearLegacyHealthStorage(localStorage)
    if (!supabase) return
    let alive = true
    let scheduled
    async function adoptSession(session) {
      const user = session?.user
      const id = user && !user.is_anonymous ? user.id : null
      if (id && (readyAccount.current === id || initializing.current === id)) return
      const revision = ++epoch.current
      const previous = stateRef.current
      readyAccount.current = null
      initializing.current = id
      syncFailureEpisode.current = false
      clearSyncCache()
      loadedHistoryMonths.current.clear()
      historyRequests.current.clear()
      setHistoryStatus({ key: null, error: '' })
      setAccountError('')
      clearTimeout(syncRetryTimer.current)
      syncRetryAttempts.current = 0
      if (!id) {
        if (previous.accountId) dispatch({ type: 'RESET' })
        setAuthLoading(false)
        return
      }
      setAuthLoading(true)
      // An account switch must never retain the previous account's observations.
      if (previous.accountId && previous.accountId !== id) dispatch({ type: 'RESET' })
      try {
        const remote = await pullFromSupabase(id)
        if (!alive || revision !== epoch.current) return
        if (remote) {
          const hasLegacyRoute = hasLegacyRoutePreferences(localStorage)
          dispatch({
            type: 'HYDRATE',
            payload: hasLegacyRoute
              ? migrateStoreV3(remote, { routePreferences: readRoutePreferences(localStorage) })
              : remote,
          })
          if (hasLegacyRoute) clearLegacyRoutePreferences(localStorage)
        } else {
          const signupDraft = readSignupDraft(localStorage, user.email)
          if (!previous.accountId && previous.onboarded && !isSupportOnlyRoute()) {
            dispatch({ type: 'HYDRATE', payload: accountStateFromGuest(previous, id, user.email) })
          } else if (signupDraft && !isSupportOnlyRoute()) {
            dispatch({
              type: 'HYDRATE',
              payload: {
                ...signupDraft,
                userId: id,
                identity: { ...signupDraft.identity, email: user.email },
              },
            })
          } else {
            if (previous.accountId || isSupportOnlyRoute()) dispatch({ type: 'RESET' })
            dispatch({ type: 'SET_AUTH_USER', userId: id, email: user.email })
          }
        }
        readyAccount.current = id
      } catch {
        if (alive && revision === epoch.current) {
          dispatch({ type: 'RESET' })
          setAccountError('Your saved tracker could not be loaded. Please reload before continuing.')
        }
      } finally {
        if (alive && revision === epoch.current) {
          initializing.current = null
          setAuthLoading(false)
        }
      }
    }
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      clearTimeout(scheduled)
      // Do not call Auth methods while its event callback holds the session lock.
      scheduled = setTimeout(() => adoptSession(session), 0)
    })
    return () => { alive = false; ++epoch.current; clearTimeout(scheduled); subscription.unsubscribe() }
  }, [])

  const retryAccountSync = useCallback(() => {
    clearTimeout(syncRetryTimer.current)
    setSyncRetryNonce((value) => value + 1)
  }, [])

  useEffect(() => {
    function retryWhenOnline() {
      if (readyAccount.current) retryAccountSync()
    }
    window.addEventListener('online', retryWhenOnline)
    return () => window.removeEventListener('online', retryWhenOnline)
  }, [retryAccountSync])

  useEffect(() => () => clearTimeout(syncRetryTimer.current), [])

  const loadHistoryMonth = useCallback(async (month) => {
    const userId = stateRef.current.accountId
    if (!userId || !(month instanceof Date) || Number.isNaN(month.getTime())) return
    const key = monthCacheKey(userId, month)
    if (loadedHistoryMonths.current.has(key)) return true
    if (historyRequests.current.has(key)) return historyRequests.current.get(key)

    const revision = epoch.current
    const request = (async () => {
      setHistoryStatus({ key, error: '' })
      try {
        const range = bufferedMonthRange(month)
        const history = await loadHistoryRange(userId, range.start, range.end)
        if (revision !== epoch.current || stateRef.current.accountId !== userId) return
        loadedHistoryMonths.current.add(key)
        dispatch({ type: 'MERGE_HISTORY', ...history })
        setHistoryStatus({ key: null, error: '' })
        return true
      } catch {
        if (revision === epoch.current) {
          setHistoryStatus({ key: null, error: 'Saved days could not be loaded. Try this month again.' })
        }
        return false
      } finally {
        historyRequests.current.delete(key)
      }
    })()
    historyRequests.current.set(key, request)
    return request
  }, [])

  const loadOlderHistory = useCallback(async (beforeDate, months) => {
    const userId = stateRef.current.accountId
    if (!userId) return null
    const revision = epoch.current
    try {
      const page = await loadHistoryPage(userId, beforeDate, months)
      if (revision !== epoch.current || stateRef.current.accountId !== userId) return null
      dispatch({ type: 'MERGE_HISTORY', dailyLogs: page.dailyLogs, periodLogs: page.periodLogs })
      return page
    } catch {
      setHistoryStatus({ key: null, error: 'Older saved days could not be loaded. Please try again.' })
      return null
    }
  }, [])

  const fingerprint = JSON.stringify({ records: trackerRecords(state), identity: state.identity })
  // Use a fresh token even for A → B → A edits and account changes. Don't
  // put a second copy of the health record into the public status object.
  const version = useMemo(() => ({}), [fingerprint, state.accountId, authLoading, syncRetryNonce])
  const syncStatus = currentSyncStatus(saveAttempt, version)
  useEffect(() => {
    if (!state.accountId || readyAccount.current !== state.accountId || authLoading || isSupportOnlyRoute()) return
    clearTimeout(syncRetryTimer.current)
    const snapshot = state
    const revision = epoch.current
    let active = true
    const timer = setTimeout(() => {
      saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
        if (!active || revision !== epoch.current || readyAccount.current !== snapshot.accountId) return
        try {
          const result = await pushToSupabase(snapshot.accountId, snapshot)
          if (!active || revision !== epoch.current) return
          clearSignupDraft(localStorage)
          clearGuestTracker(localStorage)
          setAccountError('')
          setSaveAttempt({ state: 'synced', version })
          syncRetryAttempts.current = 0
          void recordPilotMetric('save_succeeded')
          if (syncFailureEpisode.current) {
            syncFailureEpisode.current = false
            void recordPilotMetric('sync_recovered')
          }
          const current = stateRef.current
          if (JSON.stringify({ records: trackerRecords(current), identity: current.identity }) === fingerprint) {
            dispatch({ type: 'SERVER_RESULT', result })
          }
        } catch (error) {
          if (!active || revision !== epoch.current) return
          // A server response is not an offline failure, even if the browser's
          // connectivity hint is stale or inaccurate.
          const offline = error?.status == null && typeof navigator !== 'undefined' && navigator.onLine === false
          const permanent = error?.retryable === false
          if (import.meta.env.DEV) {
            console.error('Tracker sync failed', {
              code: error?.code,
              status: error?.status,
              message: error?.message,
              details: error?.details,
            })
          }
          setSaveAttempt({ state: offline ? 'offline' : permanent ? 'blocked' : 'error', version })
          if (!syncFailureEpisode.current) {
            syncFailureEpisode.current = true
            void recordPilotMetric('save_failed')
          }
          if (!offline && !permanent) {
            const delay = Math.min(30000, 5000 * (2 ** syncRetryAttempts.current))
            syncRetryAttempts.current += 1
            syncRetryTimer.current = setTimeout(
              () => setSyncRetryNonce((value) => value + 1),
              delay,
            )
          }
        }
      })
    }, 700)
    return () => { active = false; clearTimeout(timer) }
  }, [version])

  useEffect(() => {
    if (state.accountId || authLoading || isSupportOnlyRoute()) return
    // Guest logs are small and device-local. Save each committed state immediately
    // so a quick refresh or tab close cannot outrun a debounce timer.
    try {
      const saved = saveGuestTracker(localStorage, state)
      setSaveAttempt({ state: saved ? 'synced' : 'device-error', version })
    } catch {
      setSaveAttempt({ state: 'device-error', version })
    }
  }, [version])

  const periodForecast = useMemo(() => buildPeriodForecast({
    periodLogs: state.periodLogs,
    additionalStartDates: (state.cycles || []).map(cycle => cycle.start_date).filter(key => key && !state.periodLogs[key]),
    today: new Date(`${todayKey}T12:00:00`),
    onBirthControl: state.profile.onBirthControl,
    usualCycleLength: state.profile.usualCycleLength,
    excludedForecastCycles: state.profile.excludedForecastCycles,
  }), [state.periodLogs, state.cycles, state.profile.onBirthControl, state.profile.usualCycleLength,
    state.profile.excludedForecastCycles, todayKey])

  const cycleModel = useMemo(() => {
    const lastStart = periodForecast.lastStart || state.answers.lastStart
    // The questionnaire may still describe an interval the user excluded.
    const hasExclusions = periodForecast.excludedCount > 0
    return buildCycleModel({
      lastStart: lastStart && lastStart !== 'unknown' ? lastStart : null,
      cycleLength: periodForecast.cycleLength || (hasExclusions ? null : state.result?.cycleLength),
      periodLength: periodForecast.periodLength,
      onBirthControl: state.profile.onBirthControl,
      predictionsReady: state.result?.authoritative === true && state.result.patternsReady === true &&
        (!hasExclusions || periodForecast.intervalCount >= ruleValue('cycle.predictionCyclesRequired')),
    })
  }, [state.periodLogs, state.cycles, state.answers.lastStart, state.result, state.profile.onBirthControl, periodForecast])

  const cycleHistory = useMemo(() => recordedCycleHistory(state.periodLogs, state.cycles, todayKey),
    [state.periodLogs, state.cycles, todayKey])
  const position = useMemo(() => cyclePosition(cycleHistory.current, cycleModel, periodForecast, state.periodLogs, todayKey),
    [cycleHistory, cycleModel, periodForecast, state.periodLogs, todayKey])

  const value = useMemo(() => ({
    state,
    dispatch,
    cycleModel,
    cycleHistory,
    cyclePosition: position,
    periodForecast,
    authLoading,
    accountError,
    syncStatus,
    retryAccountSync,
    historyStatus,
    loadHistoryMonth,
    loadOlderHistory,
  }), [state, cycleModel, cycleHistory, position, periodForecast, authLoading, accountError, syncStatus, retryAccountSync, historyStatus, loadHistoryMonth, loadOlderHistory])
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
}

export function useStore() {
  const ctx = useContext(StoreCtx)
  if (!ctx) throw new Error('useStore must be used within StoreProvider')
  return ctx
}
