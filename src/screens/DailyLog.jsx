// Daily check-in. Keep all draft values here so switching topics never loses an answer.
import { useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { useStore } from '../state/store.jsx'
import { medicineFromLog } from '../state/storeMigration.js'
import { saveLabel } from '../lib/saveStatus.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import {
  shouldShowBleedingDetails,
  shouldShowPainRelief,
  dailySymptomOptions,
  FLOW_OPTIONS,
  trackingModulesFromProfile,
  foodSensitiveModeIsActive,
} from '../lib/trackingPreferences.js'
import MoodPicker from '../components/MoodPicker.jsx'
import usePeriodLinkChoice from '../components/usePeriodLinkChoice.jsx'
import { ENERGY_OPTIONS, moodFields, moodFromLog } from '../lib/dailyMood.js'
import { dailyLogConfirmation, hasDailyAnswers } from '../lib/dailyLogConfirmation.js'
import { groupSymptomOptions, SYMPTOM_CLUSTERS } from '../content/symptomClusters.js'
import { getTipCopy } from '../content/tipRegistry.js'
import { TopBar, Chip } from '../components/ui.jsx'
import InlineDropdown from '../components/InlineDropdown.jsx'
import MaisieLogo from '../components/MaisieLogo.jsx'
import Masthead from '../components/Masthead.jsx'
import RedFlagCard from '../components/RedFlagCard.jsx'
import MoodSafetyCard from '../components/MoodSafetyCard.jsx'
import { MOOD_ITEM_DEFINITIONS, MOOD_SEVERITY_OPTIONS } from '../engine/moodPms.js'
import { recordPilotMetric } from '../lib/pilotMetrics.js'
import { evaluateSafetyRules, ruleValue } from '../engine/rules/index.js'
import {
  Smiley,
  BookOpen, PersonSimpleRun, CalendarBlank, Bed, CheckCircle, CaretDown,
  BowlFood, DotsThreeCircle, Drop, Heartbeat, Sparkle, WarningCircle,
} from '@phosphor-icons/react'

// ── Data ──────────────────────────────────────────────────────────────────
const PAIN_TIMING_OPTIONS = [
  'Before bleeding', 'While bleeding', 'After bleeding', 'Between periods',
  'Not sure', 'Prefer not to say',
]

const MEDICINE_OPTIONS = [
  { value: true, label: 'Yes' }, { value: false, label: 'No' },
]

const MEDICINE_RELIEF_OPTIONS = [
  { value: 'full', label: 'A lot' }, { value: 'partial', label: 'A little' },
  { value: 'none', label: 'Not at all' },
]

const BLEEDING_DURATION_OPTIONS = [
  'Started today', '2-3 days', '4-7 days', 'More than 7 days',
  'Not sure', 'Prefer not to say',
]

const SLEEP_HOURS_OPTIONS = ['Under 6', '6-7', '8-9', '10+', 'Not sure', 'Prefer not to say']
const RESTED_OPTIONS = ['Rested', 'Somewhat rested', 'Not rested', 'Not sure', 'Prefer not to say']
const MOVEMENT_OPTIONS = ['Rest day', 'Light movement', 'Active', 'Hard training', 'Prefer not to say']
const MEAL_OPTIONS = [
  { value: 'all', label: 'All or nearly all' }, { value: 'most', label: 'Some' }, { value: 'few', label: 'Very few' },
  { value: 'prefer-not', label: 'Prefer not to say' },
]
const APPETITE_OPTIONS = ['Lower than usual', 'About usual', 'Higher than usual', 'Not sure', 'Prefer not to say']
const CRAVING_OPTIONS = ['Sweet', 'Salty', 'Something else', 'None', 'Not sure', 'Prefer not to say']
const WATER_OPTIONS = ['A little', 'Some', 'Plenty', 'Not sure', 'Prefer not to say']
const IRON_FOOD_OPTIONS = [
  { value: true, label: 'Yes' }, { value: false, label: 'No' },
  { value: 'not-sure', label: 'Not sure' }, { value: 'prefer-not', label: 'Prefer not to say' },
]
const CLOT_OPTIONS = ['None', 'Small', 'Large', 'Not sure', 'Prefer not to say']
const FLOODING_OPTIONS = [
  { value: true, label: 'Yes' }, { value: false, label: 'No' },
  { value: 'not-sure', label: 'Not sure' }, { value: 'prefer-not', label: 'Prefer not to say' },
]

function painTone(value) {
  if (value <= ruleValue('pain.mildMaximum')) return 'var(--pain-mild)'
  if (value <= ruleValue('pain.moderateMaximum')) return 'var(--pain-moderate)'
  if (value <= ruleValue('pain.severeMaximum')) return 'var(--pain-severe)'
  return 'var(--pain-extreme)'
}

const CLUSTER_ICONS = {
  'period-bleeding': Drop,
  'pain-cramps': Heartbeat,
  'mood-energy': Smiley,
  sleep: Bed,
  'skin-hair-body': Sparkle,
  'tummy-other': DotsThreeCircle,
  'food-fuel': BowlFood,
}

const EXCLUSIVE_CRAVING_OPTIONS = new Set(['None', 'Not sure', 'Prefer not to say'])

const IMPACTS = [
  { id: 'school',   label: 'School',   Icon: BookOpen,          color: '#7B9FD4' },
  { id: 'activity', label: 'Activity', Icon: PersonSimpleRun,   color: '#4E7554' },
  { id: 'plans',    label: 'Plans',    Icon: CalendarBlank,     color: '#713666' },
  { id: 'sleep',    label: 'Sleep',    Icon: Bed,               color: '#713666' },
  { id: 'fine',     label: 'All good', Icon: CheckCircle,       color: '#4E7554' },
]

// ── Practical post-log guidance ───────────────────────────────────────────
function getDailyTip({ symptoms, pain, impacts, vibe, foodEnabled }) {
  if (symptoms.includes('Cramps') || pain >= ruleValue('tips.pain.minimum')) {
    return getTipCopy('daily-log.pain').text
  }
  if (symptoms.includes('Headache')) {
    return getTipCopy('daily-log.headache').text
  }
  if (symptoms.includes('Nausea')) {
    return getTipCopy('daily-log.nausea').text
  }
  if (symptoms.includes('Bloating')) {
    return getTipCopy('daily-log.bloating').text
  }
  if (symptoms.includes('Back pain')) {
    return getTipCopy('daily-log.back-pain').text
  }
  if (symptoms.includes('Fatigue')) {
    return foodEnabled
      ? getTipCopy('daily-log.fatigue.food').text
      : getTipCopy('daily-log.fatigue.no-food').text
  }
  if (symptoms.includes('Sleep trouble') || impacts.includes('sleep')) {
    return getTipCopy('daily-log.sleep').text
  }
  if (symptoms.includes('Mood changes') || vibe?.value <= ruleValue('tips.mood.dailyLowMaximum')) {
    return getTipCopy('daily-log.mood').text
  }
  if (symptoms.includes('Skin breakout')) {
    return getTipCopy('daily-log.skin').text
  }
  if (impacts.includes('school') || impacts.includes('activity') || impacts.includes('plans')) {
    return getTipCopy('daily-log.impact').text
  }
  if (vibe?.value >= ruleValue('signals.moodUpbeatMinimum')) {
    return foodEnabled
      ? getTipCopy('daily-log.positive.food').text
      : getTipCopy('daily-log.positive.no-food').text
  }
  return getTipCopy('daily-log.saved').text
}

// ── Main component ────────────────────────────────────────────────────────
export default function DailyLog() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const { state, dispatch, syncStatus } = useStore()

  const todayKey = dateKeyLocal()
  const requestedDateKey = searchParams.get('date') || ''
  const dateKey = /^\d{4}-\d{2}-\d{2}$/.test(requestedDateKey) && requestedDateKey <= todayKey
    ? requestedDateKey
    : todayKey
  const existingLog = state.dailyLogs[dateKey] || {}
  const existingPeriodLog = state.periodLogs[dateKey] || {}
  const trackingModules = trackingModulesFromProfile(state.profile)
  const foodSensitive = foodSensitiveModeIsActive(state.profile, state.dailyLogs)
  const visibleSymptoms = dailySymptomOptions(trackingModules)
  const groupedSymptoms = groupSymptomOptions(visibleSymptoms)
  const isEditing = hasDailyAnswers(existingLog) || existingPeriodLog.periodPromptAnswered === true
  const isToday = dateKey === todayKey
  const returnTo = searchParams.get('from') === 'patterns' ? '/patterns' : '/home'
  function returnFromLog() {
    if (location.state?.fromSymptoms || (returnTo === '/patterns' && location.state?.fromCalendar)) navigate(-1)
    else navigate(returnTo, { state: returnTo === '/patterns' ? { calendarDay: dateKey } : null })
  }
  const displayDate = new Date(`${dateKey}T12:00:00`).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  })

  const { draft, setDraft } = useOutletContext()
  const pending = draft?.dateKey === dateKey ? draft : null
  const savedMood = moodFromLog(existingLog)
  const [vibe, setVibe] = useState(pending ? pending.mood : savedMood)
  const moodChanged = vibe?.key !== savedMood?.key
  const [periodToday, setPeriodToday] = useState(() => {
    if (existingPeriodLog.period === true || existingPeriodLog.status === 'confirmed') return true
    if (existingPeriodLog.status === 'not_period') return false
    return null
  })
  const { periodChoices, linkControl } = usePeriodLinkChoice(state.periodLogs, dateKey, periodToday)
  const [flow, setFlow] = useState(() => existingPeriodLog.flow || '')
  const [pain,    setPain]    = useState(() => typeof existingLog.pain === 'number' ? existingLog.pain : null)
  const existingSpotting = (existingLog.symptoms || []).includes('Spotting')
  const [spotting, setSpotting] = useState(() => existingSpotting ? true : null)
  const [symptoms, setSymptoms] = useState(() =>
    (pending?.symptoms ?? existingLog.symptoms ?? []).filter((symptom) => symptom !== 'Spotting')
  )
  const [impacts,  setImpacts]  = useState(() => [...(existingLog.impact || [])])
  const [painTiming, setPainTiming] = useState(() => existingLog.painTiming || '')
  const savedMedicine = medicineFromLog(existingLog)
  const [medicineTaken, setMedicineTaken] = useState(savedMedicine.medicineTaken)
  const [medicineRelief, setMedicineRelief] = useState(savedMedicine.medicineRelief)
  const [bleedingDuration, setBleedingDuration] = useState(() => existingLog.bleedingDuration || '')
  const [energy, setEnergy] = useState(() => existingLog.energy ?? null)
  const [sleepHours, setSleepHours] = useState(() => existingLog.sleepHours || '')
  const [rested, setRested] = useState(() => existingLog.rested || '')
  const [movement, setMovement] = useState(() => existingLog.movement || '')
  const [moodItems, setMoodItems] = useState(() => ({ ...(existingLog.moodItems || {}) }))
  const [functionalImpact, setFunctionalImpact] = useState(() => existingLog.functionalImpact || '')
  const [safetyConcern, setSafetyConcern] = useState(() => existingLog.safetyConcern === true)
  const [fuel, setFuel] = useState(() => ({
    meals: '', appetite: '', cravings: [], ironFood: null, water: '', ...(existingLog.fuel || {}),
  }))
  const [bleeding, setBleeding] = useState(() => ({
    clots: '', flooding: null,
    ...(existingLog.bleeding || {}),
    productFullness: {
      light: 0, moderate: 0, full: 0,
      ...(existingLog.bleeding?.productFullness || {}),
    },
  }))
  const [openCluster, setOpenCluster] = useState(null)
  const [confirmation, setConfirmation] = useState('')
  const painReliefActive = shouldShowPainRelief(trackingModules, pain)
  const bleedingDetailActive = shouldShowBleedingDetails(trackingModules, {
    period: periodToday === true,
    spotting: periodToday !== true && spotting === true,
  })
  const showIronFoodQuestion = periodToday === true || Object.values(state.periodLogs).some((log) => log?.flow === 'heavy')

  function toggleSymptom(s) {
    setSymptoms((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    )
  }

  function toggleImpact(id) {
    setImpacts((prev) => {
      if (id === 'fine') return prev.includes('fine') ? [] : ['fine']
      const withoutFine = prev.filter((x) => x !== 'fine')
      return withoutFine.includes(id) ? withoutFine.filter((x) => x !== id) : [...withoutFine, id]
    })
  }

  function toggleCraving(option) {
    setFuel((current) => {
      const previous = current.cravings || []
      if (previous.includes(option)) return { ...current, cravings: previous.filter((item) => item !== option) }
      if (EXCLUSIVE_CRAVING_OPTIONS.has(option)) return { ...current, cravings: [option] }
      return { ...current, cravings: [...previous.filter((item) => !EXCLUSIVE_CRAVING_OPTIONS.has(item)), option] }
    })
  }

  function choosePeriod(value) {
    setPeriodToday((current) => current === value ? null : value)
    if (value === false) setFlow('')
    if (value === true) setSpotting(null)
  }

  const clusterCards = SYMPTOM_CLUSTERS.map((cluster) => {
    const symptomOptions = groupedSymptoms.find((group) => group.id === cluster.id)?.symptoms || []
    const showsPainDetails = cluster.id === 'pain-cramps' && painReliefActive
    const showsBleedingDetails = cluster.id === 'period-bleeding' && bleedingDetailActive
    const moduleVisible = {
      'period-bleeding': true,
      'pain-cramps': true,
      'mood-energy': true,
      sleep: trackingModules.sleep,
      'skin-hair-body': trackingModules.skinHair,
      'tummy-other': trackingModules.symptoms,
      'food-fuel': trackingModules.food && !foodSensitive,
    }[cluster.id]
    const selectedSymptoms = symptomOptions.filter((symptom) => symptoms.includes(symptom))
    const detailCount = cluster.id === 'pain-cramps'
      ? Number(pain !== null) + Number(impacts.length > 0) + Number(Boolean(painTiming)) + Number(medicineTaken !== null) + Number(Boolean(medicineRelief))
      : cluster.id === 'period-bleeding'
        ? Number(periodToday !== null) + Number(periodToday === false && spotting !== null) + Number(Boolean(bleedingDuration)) +
          Number(Boolean(bleeding.clots)) + Number(bleeding.flooding !== null) + Number(Object.values(bleeding.productFullness).some(Boolean))
        : cluster.id === 'mood-energy'
          ? Number(energy !== null) + Number(Boolean(movement)) +
            Object.keys(moodItems).length + Number(Boolean(functionalImpact)) + Number(safetyConcern)
          : cluster.id === 'sleep'
            ? Number(Boolean(sleepHours)) + Number(Boolean(rested))
            : cluster.id === 'food-fuel'
              ? Number(Boolean(fuel.meals)) + Number(Boolean(fuel.appetite)) + Number(fuel.cravings.length > 0) + Number(fuel.ironFood !== null) + Number(Boolean(fuel.water))
              : 0
    const label = {
      'period-bleeding': trackingModules.bleedingDetail ? 'Period & bleeding' : 'Period',
      'pain-cramps': 'Pain & cramps',
      'mood-energy': trackingModules.moodPms ? 'Energy & mood details' : trackingModules.movement ? 'Energy & movement' : 'Energy',
      'skin-hair-body': 'Skin & body',
      'tummy-other': 'Other symptoms',
      'food-fuel': 'Food & water',
    }[cluster.id] || cluster.label
    const preview = {
      'period-bleeding': periodToday === true ? FLOW_OPTIONS.find(item => item.value === flow)?.label || 'Yes'
        : periodToday === false ? (spotting ? 'Spotting' : 'No') : null,
      'pain-cramps': pain === null ? null : `${pain}/10`,
      'mood-energy': ENERGY_OPTIONS.find(item => item.value === energy)?.label,
      sleep: sleepHours ? (/\d/.test(sleepHours) ? sleepHours + ' h' : sleepHours) : rested,
    }[cluster.id]
    const count = selectedSymptoms.length + detailCount
    const selection = count === 1 && selectedSymptoms.length ? selectedSymptoms[0] : count ? `${count} selected` : ''
    return { ...cluster, label, symptomOptions, showsPainDetails, showsBleedingDetails, visible: moduleVisible,
      preview: preview || selection }
  }).filter((cluster) => cluster.visible)

  function handleLogIt() {
    const editedAt = isEditing || !isToday ? new Date().toISOString() : undefined
    const clearOptionalFields = moodChanged ? ['mood'] : []
    if (painReliefActive) clearOptionalFields.push('painTiming', 'medicineTaken', 'medicineRelief')
    if (bleedingDetailActive) clearOptionalFields.push('bleeding', 'bleedingDuration')
    if (trackingModules.bleedingDetail && periodToday === false && spotting === false) {
      clearOptionalFields.push('bleeding', 'bleedingDuration', 'bleedingExperience')
    }
    clearOptionalFields.push('energy')
    if (trackingModules.sleep) clearOptionalFields.push('sleepHours', 'rested')
    if (trackingModules.movement) clearOptionalFields.push('movement')
    if (trackingModules.food && !foodSensitive) clearOptionalFields.push('fuel')
    if (trackingModules.moodPms) clearOptionalFields.push('moodItems', 'functionalImpact', 'safetyConcern')
    const symptomsToSave = [...symptoms]
    if (trackingModules.bleedingDetail) {
      if (periodToday !== true && spotting === true) symptomsToSave.push('Spotting')
    } else if (existingSpotting) {
      symptomsToSave.push('Spotting')
    }
    dispatch({
      type: 'LOG_DAILY', dateKey, editedAt,
      ...(moodChanged ? moodFields(vibe) : {}),
      symptoms: symptomsToSave,
      pain: pain ?? undefined,
      clearPain: isEditing && pain === null,
      impact: impacts.filter((id) => id !== 'fine'),
      energy,
      ...(trackingModules.sleep ? { sleepHours, rested } : {}),
      ...(trackingModules.movement ? { movement } : {}),
      ...(trackingModules.food && !foodSensitive ? { fuel } : {}),
      ...(trackingModules.moodPms ? { moodItems, functionalImpact, safetyConcern } : {}),
      ...(painReliefActive ? { painTiming, medicineTaken, medicineRelief } : {}),
      ...(bleedingDetailActive ? { bleeding, bleedingDuration } : {}),
      clearOptionalFields,
    })
    if (periodToday !== null) {
      dispatch({
        type: 'UPDATE_PERIOD_STATUS',
        dateKey,
        periodChoices,
        period: periodToday,
        periodPromptAnswered: true,
        flow: periodToday ? flow : '',
        source: 'daily-log',
        editedAt,
      })
    }
    if (!isEditing && isToday) void recordPilotMetric('checkin_completed')
    setDraft(null)
    setConfirmation(isEditing ? 'Changes saved' : 'Check-in saved')
  }

  const dailyTip      = getDailyTip({ symptoms, pain: pain ?? 0, impacts, vibe, foodEnabled: trackingModules.food && !foodSensitive })
  const symptomsForSafety = [
    ...symptoms,
    ...(periodToday !== true && spotting === true ? ['Spotting'] : []),
  ]
  const currentLogForSafety = {
    ...existingLog,
    symptoms: symptomsForSafety,
    pain: pain ?? existingLog.pain,
    ...(bleedingDetailActive ? { bleeding, bleedingDuration } : {}),
    moodItems,
    functionalImpact,
    safetyConcern,
  }
  const safety = evaluateSafetyRules({ dailyLogs: {
    ...state.dailyLogs,
    [dateKey]: currentLogForSafety,
  }, now: todayKey })
  const moodSafety = safety.mood
  const isHighPain    = (pain ?? 0) >= ruleValue('safety.legacyHighPainMinimum')
  const hasSpotting   = periodToday !== true && spotting === true
  const hasSpottingPain = hasSpotting && (pain ?? 0) >= ruleValue('safety.legacySpottingPainMinimum')
  const hasHeavyBleeding = bleedingDetailActive && (
    bleeding.flooding === true || Number(bleeding.productFullness?.full) > 0
  )
  const showPhysicalCheckIn = safety.physical.active || hasHeavyBleeding || isHighPain || hasSpottingPain
  const physicalConcern = hasHeavyBleeding && (isHighPain || hasSpottingPain)
    ? 'bleeding-and-pain'
    : hasHeavyBleeding
      ? 'bleeding'
      : 'pain'

  // ── Post-log confirmation + instant tip ──────────────────────────────
  if (confirmation) {
    return (
      <div className="screen">
        <TopBar onBack={returnFromLog} />
        <div style={{ marginTop: 28, textAlign: 'center' }}>
          <MaisieLogo size={60} />
          <h2 aria-live="polite" style={{ margin: '14px 0 4px', fontSize: 22 }}>
            {saveLabel(syncStatus, confirmation)}
          </h2>
          <p className="muted" style={{ fontSize: 13, margin: 0 }}>
            {dailyLogConfirmation({ vibeLabel: vibe?.label, symptoms, pain })}
          </p>
        </div>

        {moodSafety.active && <div style={{ marginTop: 20 }}><MoodSafetyCard /></div>}
        {showPhysicalCheckIn && (
          <RedFlagCard
            concern={physicalConcern}
            promptCare={safety.physical.triggered}
            onDismiss={returnFromLog}
          />
        )}
        {!moodSafety.active && !showPhysicalCheckIn && syncStatus.state === 'synced' && (
          /* Instant tip payoff */
          <div
            style={{
              background: 'linear-gradient(135deg, var(--pink-light, #FFF0F5) 0%, #F5F0FF 100%)',
              border: '1.5px solid rgba(180, 80, 140, 0.15)',
              borderRadius: 18,
              padding: '18px 16px',
              marginTop: 20,
            }}
          >
            <p
              style={{
                margin: '0 0 6px',
                fontSize: 11,
                fontWeight: 700,
                textTransform: 'uppercase',
                letterSpacing: '0.08em',
                color: 'var(--pink-accent, #713666)',
              }}
            >
              Tip from Maisie
            </p>
            <p style={{ margin: 0, fontSize: 15, lineHeight: 1.55, color: '#3F0824' }}>
              {dailyTip}
            </p>
          </div>
        )}

        <div style={{ marginTop: 'auto', paddingTop: 24 }}>
          <button
            id="log-done-home"
            type="button"
            style={{
              width: '100%',
              padding: '15px',
              border: 'none',
              borderRadius: 14,
              background: 'var(--pink-accent, #713666)',
              color: '#fff',
              fontSize: 15,
              fontWeight: 700,
              cursor: 'pointer',
            }}
            onClick={returnFromLog}
          >
            {location.state?.fromSymptoms ? 'Back to my symptoms' : returnTo === '/patterns' ? 'Back to My Body' : 'Back to home'}
          </button>
        </div>
      </div>
    )
  }

  // ── Main micro-logger panel ──────────────────────────────────────────
  const canLog = isEditing ||
    vibe !== null ||
    periodToday !== null ||
    pain !== null ||
    symptoms.some((symptom) => visibleSymptoms.includes(symptom)) ||
    impacts.length > 0 ||
    energy !== null ||
    (trackingModules.sleep && Boolean(sleepHours || rested)) ||
    (trackingModules.movement && Boolean(movement)) ||
    (trackingModules.food && !foodSensitive && Boolean(fuel.meals || fuel.appetite || fuel.cravings.length || fuel.ironFood !== null || fuel.water)) ||
    (trackingModules.moodPms && Boolean(Object.keys(moodItems).length || functionalImpact || safetyConcern)) ||
    (painReliefActive && Boolean(painTiming || medicineTaken !== null || medicineRelief)) ||
    (bleedingDetailActive && Boolean(bleedingDuration || bleeding.clots || bleeding.flooding !== null || Object.values(bleeding.productFullness).some(Boolean)))

  return (
    <div className="screen screen--pad-bottom screen--branded" id="daily-log-screen">
      <Masthead
        onBack={returnFromLog}
        eyebrow={isEditing ? 'Edit daily log' : 'Daily check-in'}
        title={isToday ? 'Today' : displayDate}
        overlap
      />

      <section className="daily-opening" aria-labelledby="daily-mood-title">
        <h2 id="daily-mood-title">{isToday ? 'How’s today feeling?' : 'How did you feel?'}</h2>
        <MoodPicker compact labelledBy="daily-mood-title" mood={vibe} onChange={setVibe} />
      </section>

      <section className="daily-topics" aria-labelledby="daily-topics-title">
        <h2 id="daily-topics-title">What would you like to update?</h2>
        <div className="daily-topic-list" onFocus={event => {
          // InlineDropdown focuses its first option without scrolling the screen.
          const menu = event.target.closest('[role="listbox"]')
          if (menu && !menu.contains(event.relatedTarget)) menu.scrollIntoView({ block: 'nearest' })
        }}>
          {clusterCards.map((cluster) => (
            <SymptomClusterCard
              key={cluster.id}
              cluster={cluster}
              open={openCluster === cluster.id}
              onToggle={() => setOpenCluster(current => current === cluster.id ? null : cluster.id)}
            >
              {cluster.id === 'period-bleeding' && <>
                <p style={{ margin: '0 0 10px', fontWeight: 700, fontSize: 15 }}>
                  {isToday ? 'Are you on your period today?' : 'Were you on your period that day?'}
                </p>
                <div className="chips" style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
                  <Chip selected={periodToday === true} onClick={() => choosePeriod(true)}>Yes</Chip>
                  <Chip selected={periodToday === false} onClick={() => choosePeriod(false)}>No</Chip>
                </div>
                {linkControl}
                {periodToday === true && (
                  <div style={{ marginTop: 14 }}>
                    <p style={{ margin: '0 0 9px', fontSize: 13.5, fontWeight: 700 }}>How was the flow? <span className="muted" style={{ fontWeight: 400 }}>(optional)</span></p>
                    <div className="chips" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))' }}>
                      {FLOW_OPTIONS.map((option) => (
                        <Chip key={option.value} selected={flow === option.value} onClick={() => setFlow((current) => current === option.value ? '' : option.value)}>{option.label}</Chip>
                      ))}
                    </div>
                  </div>
                )}
              </>}

              {cluster.id === 'pain-cramps' && (
                <PainScale pain={pain} setPain={setPain} />
              )}

              {cluster.id === 'mood-energy' && (
                <>
                  <ValueChoice
                    label="How was your energy?"
                    options={ENERGY_OPTIONS}
                    value={energy}
                    onChange={(value) => setEnergy(value === energy ? null : value)}
                  />
                  {trackingModules.movement && (
                    <OptionalChoice label="How much did you move?" options={MOVEMENT_OPTIONS} value={movement} onChange={(value) => setMovement(value === movement ? '' : value)} />
                  )}
                  {trackingModules.moodPms && (
                    <details className="daily-details">
                      <summary>More about your mood <CaretDown aria-hidden="true" /></summary>
                      <MoodPmsQuestions
                        values={moodItems}
                        onChange={setMoodItems}
                        functionalImpact={functionalImpact}
                        onImpactChange={setFunctionalImpact}
                        safetyConcern={safetyConcern}
                        onSafetyChange={setSafetyConcern}
                      />
                    </details>
                  )}
                </>
              )}

              {cluster.id === 'sleep' && <>
                <OptionalChoice label="About how long did you sleep?" options={SLEEP_HOURS_OPTIONS} value={sleepHours} onChange={(value) => setSleepHours(value === sleepHours ? '' : value)} />
                <OptionalChoice label="How rested did you feel?" options={RESTED_OPTIONS} value={rested} onChange={(value) => setRested(value === rested ? '' : value)} />
              </>}

              {cluster.id === 'period-bleeding' && trackingModules.bleedingDetail && periodToday === false && (
                <ValueChoice
                  label="Did you notice spotting or unexpected bleeding?"
                  options={[{ value: true, label: 'Yes' }, { value: false, label: 'No' }]}
                  value={spotting}
                  onChange={(value) => setSpotting(value === spotting ? null : value)}
                />
              )}

              {cluster.symptomOptions.length > 0 && (
                <div className={cluster.id === 'mood-energy' || cluster.id === 'sleep' || cluster.id === 'pain-cramps' ? 'symptom-cluster__symptoms symptom-cluster__symptoms--separated' : 'symptom-cluster__symptoms'}>
                  {cluster.symptomOptions.length > 4
                    ? <InlineDropdown
                        multiple
                        value={symptoms.filter((symptom) => cluster.symptomOptions.includes(symptom))}
                        options={cluster.symptomOptions.map((symptom) => ({ value: symptom, label: symptom }))}
                        placeholder="Choose any symptoms"
                        onChange={(nextValues) => {
                          setSymptoms((current) => [
                            ...current.filter((symptom) => !cluster.symptomOptions.includes(symptom)),
                            ...nextValues,
                          ])
                        }}
                      />
                    : <div className="chips">
                        {cluster.symptomOptions.map((symptom) => (
                          <Chip
                            key={symptom}
                            selected={symptoms.includes(symptom)}
                            onClick={() => toggleSymptom(symptom)}
                          >
                            {symptom}
                          </Chip>
                        ))}
                      </div>}
                </div>
              )}

              {cluster.id === 'pain-cramps' && (
                <ImpactSelector impacts={impacts} onToggle={toggleImpact} />
              )}

              {cluster.showsPainDetails && <>
                <OptionalChoice
                  label="When did the pain happen?"
                  options={PAIN_TIMING_OPTIONS}
                  value={painTiming}
                  onChange={(value) => setPainTiming(value === painTiming ? '' : value)}
                />
                <ValueChoice
                  label="Did you take pain medicine?"
                  options={MEDICINE_OPTIONS}
                  value={medicineTaken}
                  onChange={(value) => {
                    setMedicineTaken(value === medicineTaken ? null : value)
                    if (value !== true || value === medicineTaken) setMedicineRelief('')
                  }}
                />
                {medicineTaken === true && (
                  <ValueChoice
                    label="How much relief did you get?"
                    options={MEDICINE_RELIEF_OPTIONS}
                    value={medicineRelief}
                    onChange={(value) => setMedicineRelief(value === medicineRelief ? '' : value)}
                  />
                )}
              </>}

              {cluster.showsBleedingDetails && (
                <details className="daily-details">
                  <summary>Bleeding details <CaretDown aria-hidden="true" /></summary>
                  <div>
                    <p style={{ margin: '0 0 3px', fontSize: 14, fontWeight: 700 }}>{isToday ? 'Protection used today' : 'Protection used that day'}</p>
                    <p className="muted" style={{ margin: '0 0 9px', fontSize: 12 }}>Add how full each pad, tampon, cup, or underwear was when changed.</p>
                    <div style={{ display: 'grid', gap: 8 }}>
                      {[
                        ['light', 'Lightly full'], ['moderate', 'About half full'], ['full', 'Fully soaked'],
                      ].map(([key, label]) => (
                        <CountStepper key={key} label={label} value={bleeding.productFullness[key]} onChange={(value) => setBleeding((current) => ({ ...current, productFullness: { ...current.productFullness, [key]: value } }))} />
                      ))}
                    </div>
                  </div>
                  <OptionalChoice label="Did you notice clots?" options={CLOT_OPTIONS} value={bleeding.clots} onChange={(value) => setBleeding((current) => ({ ...current, clots: value === current.clots ? '' : value }))} />
                  <ValueChoice label="Did bleeding suddenly soak through?" options={FLOODING_OPTIONS} value={bleeding.flooding} onChange={(value) => setBleeding((current) => ({ ...current, flooding: value === current.flooding ? null : value }))} />
                  <OptionalChoice
                    label="How long has this bleeding lasted?"
                    options={BLEEDING_DURATION_OPTIONS}
                    value={bleedingDuration}
                    onChange={(value) => setBleedingDuration(value === bleedingDuration ? '' : value)}
                  />
                </details>
              )}

              {cluster.id === 'food-fuel' && <>
                <ValueChoice label="How many of your usual meals or snacks did you have?" options={MEAL_OPTIONS} value={fuel.meals} onChange={(value) => setFuel((current) => ({ ...current, meals: value === current.meals ? '' : value }))} />
                <OptionalChoice label="How was your appetite?" options={APPETITE_OPTIONS} value={fuel.appetite} onChange={(value) => setFuel((current) => ({ ...current, appetite: value === current.appetite ? '' : value }))} />
                <OptionalChoice label="Any cravings?" options={CRAVING_OPTIONS} value={fuel.cravings} onChange={toggleCraving} multiple exclusiveValues={[...EXCLUSIVE_CRAVING_OPTIONS]} />
                {showIronFoodQuestion && <ValueChoice label="Did you have an iron-rich food today?" options={IRON_FOOD_OPTIONS} value={fuel.ironFood} onChange={(value) => setFuel((current) => ({ ...current, ironFood: value === current.ironFood ? null : value }))} />}
                <OptionalChoice label="How was your water intake?" options={WATER_OPTIONS} value={fuel.water} onChange={(value) => setFuel((current) => ({ ...current, water: value === current.water ? '' : value }))} />
              </>}
            </SymptomClusterCard>
          ))}
        </div>
      </section>

      <div className="daily-log-save">
        <button
          id="log-it-button"
          className="btn btn--primary btn--block"
          type="button"
          disabled={!canLog}
          onClick={handleLogIt}
        >
          {isEditing ? 'Save changes' : 'Save check-in'}
        </button>
        <p>{!canLog ? 'One answer is enough' : isEditing ? 'Only this day will change'
          : state.accountId ? 'Saves to your account' : 'Saves on this device'}</p>
      </div>
    </div>
  )
}

function PainScale({ pain, setPain }) {
  return (
    <fieldset className="pain-scale">
      <legend className="pain-scale__title">
        Pain level
      </legend>
      <div className="pain-scale__points">
        {Array.from({ length: 11 }, (_, i) => {
          const val = i
          const isSelected = pain === val
          const isUnder    = pain !== null && val <= pain
          const dotColor = painTone(val)
          return (
            <button
              key={val}
              id={`pain-dot-${val}`}
              type="button"
              aria-label={val === 0 ? 'Pain 0, no pain' : `Pain ${val}`}
              aria-pressed={isSelected}
              onClick={() => setPain(isSelected ? null : val)}
              className={`pain-scale__point${isUnder ? ' is-filled' : ''}${isSelected ? ' is-selected' : ''}`}
              style={{ '--pain-point-color': dotColor }}
            >
              <span className="pain-scale__number" aria-hidden="true">{val}</span>
            </button>
          )
        })}
      </div>
      <div className="pain-scale__anchors">
        <span>0 · none</span>
        <span>10 · worst</span>
      </div>
      {pain !== null && (
        <p
          style={{ color: painTone(pain) }}
          className="pain-scale__status"
          role="status"
        >
          {pain === 0 ? 'No pain' : pain <= ruleValue('pain.mildMaximum') ? 'Mild' : pain <= ruleValue('pain.moderateMaximum') ? 'Moderate' : pain <= ruleValue('pain.severeMaximum') ? 'Severe' : 'Extreme'} · {pain}/10
        </p>
      )}
    </fieldset>
  )
}

function SymptomClusterCard({ cluster, open, onToggle, children }) {
  const Icon = CLUSTER_ICONS[cluster.id] || DotsThreeCircle
  const panelId = `symptom-cluster-${cluster.id}`
  const row = useRef(null)

  // A taller topic above this one may have just collapsed.
  useLayoutEffect(() => {
    if (!open || !row.current) return
    const screen = row.current.closest('.screen')
    const top = row.current.getBoundingClientRect().top
    const bottom = screen.querySelector('.daily-log-save').getBoundingClientRect().top
    if (top < screen.getBoundingClientRect().top || bottom - top < 200) {
      row.current.scrollIntoView({ block: 'start' })
    }
  }, [open])

  return (
    <section className={`symptom-cluster${open ? ' symptom-cluster--open' : ''}`} data-topic={cluster.id}>
      <button ref={row} type="button" className="daily-topic" aria-expanded={open}
        aria-controls={panelId} onClick={onToggle}>
        <span className="daily-topic__icon"><Icon size={20} weight="duotone" aria-hidden="true" /></span>
        <span className="daily-topic__label">{cluster.label}</span>
        {cluster.preview && <span className="daily-topic__preview">{cluster.preview}</span>}
        <CaretDown className="daily-topic__caret" size={16} weight="bold" aria-hidden="true" />
      </button>
      <div id={panelId} className="symptom-cluster__panel" hidden={!open}>
        {open && children}
      </div>
    </section>
  )
}

function MoodPmsQuestions({ values, onChange, functionalImpact, onImpactChange, safetyConcern, onSafetyChange }) {
  return (
    <div className="mood-pms-questions">
      <div className="mood-pms-questions__intro">
        <strong>Mood details</strong>
        <span>Optional. These help compare how you feel before and after your period.</span>
      </div>
      {MOOD_ITEM_DEFINITIONS.map((item) => (
        <fieldset className="mood-pms-item" key={item.id}>
          <legend>{item.label}</legend>
          <div className="mood-pms-scale">
            {MOOD_SEVERITY_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={values[item.id] === option.value}
                onClick={() => onChange((current) => {
                  const next = { ...current }
                  if (next[item.id] === option.value) delete next[item.id]
                  else next[item.id] = option.value
                  return next
                })}
              >
                <span>{option.value}</span>
                <small>{option.label}</small>
              </button>
            ))}
          </div>
        </fieldset>
      ))}
      <ValueChoice
        label="Did these feelings get in the way today?"
        options={[
          { value: 'none', label: 'Not at all' },
          { value: 'some', label: 'A little' },
          { value: 'a_lot', label: 'A lot' },
        ]}
        value={functionalImpact}
        onChange={(value) => onImpactChange(value === functionalImpact ? '' : value)}
      />
      <button
        type="button"
        className={`daily-log-choice mood-safety-choice${safetyConcern ? ' mood-safety-choice--selected' : ''}`}
        aria-pressed={safetyConcern}
        onClick={() => onSafetyChange((current) => !current)}
      >
        <WarningCircle size={20} weight="duotone" aria-hidden="true" />
        I am not feeling safe
      </button>
      {safetyConcern && <MoodSafetyCard compact />}
    </div>
  )
}

function ImpactSelector({ impacts, onToggle }) {
  return (
    <div style={{ marginTop: 18 }}>
      <p style={{ margin: '0 0 10px', fontWeight: 700, fontSize: 14 }}>Did it affect your day?</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 7 }}>
        {IMPACTS.map(({ id, label, Icon, color }) => {
          const selected = impacts.includes(id)
          return (
            <button
              key={id}
              id={`impact-${id}`}
              type="button"
              className="daily-log-choice"
              aria-label={label}
              aria-pressed={selected}
              onClick={() => onToggle(id)}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                minWidth: 0, padding: '9px 2px', border: `1.5px solid ${selected ? color : 'rgba(44,24,16,0.08)'}`,
                borderRadius: 10, background: selected ? `color-mix(in srgb, ${color} 12%, white)` : '#fff',
                cursor: 'pointer', transition: 'border 0.12s ease, background 0.12s ease',
              }}
            >
              <Icon size={20} weight={selected ? 'fill' : 'regular'} color={selected ? color : 'rgba(44,24,16,0.35)'} />
              <span style={{ fontSize: 9.5, fontWeight: 600, color: selected ? color : 'rgba(44,24,16,0.5)', textAlign: 'center', lineHeight: 1.15 }}>
                {label}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

function OptionalChoice({ label, options, value, onChange, multiple = false, exclusiveValues = [] }) {
  const dropdownOptions = options.map((option) => ({ value: option, label: option }))
  function handleMultiChange(nextValues) {
    const previousValues = Array.isArray(value) ? value : []
    const changedOption = nextValues.find((option) => !previousValues.includes(option)) || previousValues.find((option) => !nextValues.includes(option))
    if (changedOption) onChange(changedOption)
  }
  return (
    <div style={{ marginTop: 18 }}>
      <p style={{ margin: '0 0 9px', fontSize: 14, fontWeight: 700 }}>{label}</p>
      {options.length > 4
        ? <InlineDropdown
            multiple={multiple}
            exclusiveValues={exclusiveValues}
            value={value}
            options={dropdownOptions}
            placeholder={multiple ? 'Choose any that apply' : 'Choose an answer'}
            onChange={multiple ? handleMultiChange : onChange}
          />
        : <div className="chips">
            {options.map((option) => (
              <Chip
                key={option}
                selected={multiple ? value.includes(option) : value === option}
                onClick={() => onChange(option)}
              >
                {option}
              </Chip>
            ))}
          </div>}
    </div>
  )
}

function ValueChoice({ label, options, value, onChange }) {
  const dropdownOptions = options.map((option) => ({ value: option.value, label: option.label }))
  return (
    <div style={{ marginTop: 18 }}>
      <p style={{ margin: '0 0 9px', fontSize: 14, fontWeight: 700 }}>{label}</p>
      {options.length > 4
        ? <InlineDropdown
            value={value}
            options={dropdownOptions}
            placeholder="Choose an answer"
            onChange={onChange}
          />
        : <div className="chips">
            {options.map((option) => (
              <Chip key={String(option.value)} selected={value === option.value} onClick={() => onChange(option.value)}>
                {option.label}
              </Chip>
            ))}
          </div>}
    </div>
  )
}

function CountStepper({ label, value, onChange }) {
  return (
    <div style={{ minHeight: 48, display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 42px 32px 42px', alignItems: 'center', gap: 6, padding: '6px 8px 6px 12px', border: '1px solid rgba(63,8,36,0.1)', borderRadius: 10 }}>
      <span style={{ fontSize: 13, fontWeight: 650 }}>{label}</span>
      <button type="button" aria-label={`Remove one ${label.toLowerCase()}`} onClick={() => onChange(Math.max(0, value - 1))} disabled={value === 0} style={{ minWidth: 42, minHeight: 42, border: 0, borderRadius: 8, background: '#F4EDF7', color: '#713666', fontSize: 22 }}>-</button>
      <strong style={{ textAlign: 'center', fontSize: 14 }}>{value}</strong>
      <button type="button" aria-label={`Add one ${label.toLowerCase()}`} onClick={() => onChange(Math.min(12, value + 1))} disabled={value >= 12} style={{ minWidth: 42, minHeight: 42, border: 0, borderRadius: 8, background: '#F4EDF7', color: '#713666', fontSize: 20 }}>+</button>
    </div>
  )
}
