// Screen 6, Home / daily dashboard (TRD Section 6, 13.2)
// Calendar view, current phase, today's tip card, inline check-in, recent activity.
// The background + card accents tint to the current predicted phase (13.2.3);
// BC users get a neutral pink/berry tint (no phase prediction).
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../state/store.jsx'
import { saveLabel } from '../lib/saveStatus.js'
import CheckInStart from '../components/CheckInStart.jsx'
import { addDays, dateKeyLocal, diffDays, phaseForDateWithObservations, PHASE_META } from '../engine/cyclePredictor.js'
import { selectDailyTips } from '../engine/tipEngine.js'
import { deriveBodySignals, groupBodySignals } from '../engine/bodySignals.js'
import { buildPatternEvidence } from '../engine/patternInsights.js'
import { buildRouteSummary } from '../engine/routeSummary.js'
import { evaluateSafetyRules, ruleValue } from '../engine/rules/index.js'
import { features } from '../config/features.js'
import { Card } from '../components/ui.jsx'
import PeriodDaySheet from '../components/PeriodDaySheet.jsx'
import UsualCycleLength from '../components/UsualCycleLength.jsx'
import { periodDate } from '../engine/cycleHistory.js'
import ProgressiveCheckin from './ProgressiveCheckin.jsx'
import Masthead from '../components/Masthead.jsx'
import MaisieLogo from '../components/MaisieLogo.jsx'
import InfoButton from '../components/InfoButton.jsx'
import FounderHistory from '../components/FounderHistory.jsx'
import FoodSupportCard from '../components/FoodSupportCard.jsx'
import MoodSafetyCard from '../components/MoodSafetyCard.jsx'
import { foodSensitiveModeIsActive } from '../lib/trackingPreferences.js'
import { ArrowRight, CalendarBlank, ClipboardText } from '@phosphor-icons/react'

function recentCheckInCount(dailyLogs = {}, today = new Date(), days = ruleValue('home.recentLoggingWindowDays')) {
  let count = 0
  for (let i = 0; i < days; i++) {
    const key = dateKeyLocal(addDays(today, -i))
    const log = dailyLogs[key]
    if (log?.checkinCompleted || log?.mood || log?.vibe !== undefined || log?.symptoms?.length || log?.pain !== undefined || log?.impact !== undefined) {
      count += 1
    }
  }
  return count
}

export default function Home() {
  const navigate = useNavigate()
  const { state, dispatch, syncStatus, cycleModel, periodForecast, cyclePosition: position } = useStore()
  const [editingPeriod, setEditingPeriod] = useState(false)
  const [editingLength, setEditingLength] = useState(false)
  const [savedPeriodDate, setSavedPeriodDate] = useState(null)
  const now = new Date()
  const todayKey = dateKeyLocal(now)
  const todayLog = state.dailyLogs[todayKey] || {}
  const todayPeriodLog = state.periodLogs[todayKey] || {}
  const periodStartedToday = todayPeriodLog.period === true

  const phaseInfo = phaseForDateWithObservations(cycleModel, state.periodLogs, now)
  const phase = phaseInfo.observed ? 'menstrual' : position.phase
  const supportPhase = cycleModel.onBirthControl ? phaseInfo.phase : phase
  const meta = phase ? PHASE_META[phase] : null
  const prediction = periodForecast.displayable ? periodForecast : null
  const latestPeriodStartKey = position.start
  const daysSinceLatestPeriod = latestPeriodStartKey
    ? diffDays(now, new Date(`${latestPeriodStartKey}T00:00:00`))
    : null
  const isPeriodAskWindow = prediction
    ? diffDays(now, addDays(prediction.earliestStart, -ruleValue('cycle.periodPromptLeadDays'))) >= 0 && diffDays(now, prediction.latestStart) <= 0
    : false
  const isEarlyPeriodAskWindow = !periodForecast.eligible &&
    daysSinceLatestPeriod !== null &&
    daysSinceLatestPeriod >= ruleValue('cycle.earlyPromptMinimumDays') &&
    daysSinceLatestPeriod <= ruleValue('cycle.earlyPromptMaximumDays')
  const possiblePeriodToday = todayPeriodLog.status === 'possible' && todayPeriodLog.period !== true
  const promptDue = !periodStartedToday && !todayPeriodLog.periodPromptAnswered &&
    (possiblePeriodToday || isPeriodAskWindow || isEarlyPeriodAskWindow)
  const phaseLabel = meta && (phase === 'menstrual' ? 'Estimated period' : meta.label.charAt(0).toUpperCase() + meta.label.slice(1))
  const showCycleDay = !phaseInfo.observed && position.day != null
  const phaseSubtitle = phaseInfo.observed
    ? phaseInfo.loggedPeriodDays ? 'Period logged' : `Period day ${phaseInfo.dayOfPeriod}`
    : showCycleDay ? `Cycle day ${position.day}` : 'Your period'
  let phaseDetail = ''
  if (phaseInfo.observed) {
    const start = phaseInfo.observedPeriodStart
    const dates = start === todayKey ? periodDate(todayKey) : `${periodDate(start)} – ${periodDate(todayKey)}`
    const recordedDates = phaseInfo.loggedPeriodDays ? `${phaseInfo.loggedPeriodDays} days since ${periodDate(start)}` : dates
    phaseDetail = `Recorded ${recordedDates}${todayPeriodLog.flow ? ` · ${todayPeriodLog.flow} flow` : ''}`
  } else if (promptDue) {
    phaseDetail = possiblePeriodToday ? 'Still on your period today?' : 'Did your period start today?'
  } else if (periodForecast.calendarWindows.length) {
    const next = periodForecast.calendarWindows[0]
    const from = periodDate(dateKeyLocal(next.earliestStart))
    const to = periodDate(dateKeyLocal(next.latestStart))
    const rough = ['initial', 'variable'].includes(periodForecast.planningMode)
    phaseDetail = `${rough ? 'Rough estimate' : 'Estimated start'} · ${from} – ${to}`
  } else if (periodForecast.planningMode === 'past') {
    phaseDetail = 'The last estimate has passed. Check your dates in the calendar.'
  } else if (latestPeriodStartKey) {
    phaseDetail = `Last period started ${periodDate(latestPeriodStartKey)}`
  }

  const tipSelection = useMemo(() => selectDailyTips({
    phase: supportPhase,
    phaseTips: state.notifyPrefs.phaseTips,
    profile: state.profile,
    dailyLogs: state.dailyLogs,
    periodLogs: state.periodLogs,
    tipHistory: state.tipHistory,
    date: now,
  }), [supportPhase, state.notifyPrefs.phaseTips, state.profile, state.dailyLogs, state.periodLogs, state.tipHistory, todayKey])
  const tip = tipSelection.primary
  const tipAction = tip?.action || tip?.text || tip?.actions?.[0]
  const foodSensitive = useMemo(
    () => foodSensitiveModeIsActive(state.profile, state.dailyLogs),
    [state.profile, state.dailyLogs],
  )
  useEffect(() => {
    const visibleIds = tip ? [tip.id] : []
    if (visibleIds.some((id) => state.tipHistory?.[id] !== todayKey)) {
      dispatch({ type: 'RECORD_TIPS', dateKey: todayKey, ids: visibleIds })
    }
  }, [dispatch, state.tipHistory, tip, todayKey])
  const signals = useMemo(
    () => deriveBodySignals(state.dailyLogs, state.profile, { today: now }),
    [state.dailyLogs, state.profile, todayKey],
  )
  const signalGroups = useMemo(() => groupBodySignals(signals, state.profile), [signals, state.profile])
  const patternEvidence = useMemo(
    () => buildPatternEvidence(state.dailyLogs, state.periodLogs, now, ruleValue('observations.homeWindowDays')),
    [state.dailyLogs, state.periodLogs, todayKey],
  )
  const attentionItems = useMemo(() => {
    const bodyItems = signalGroups.changed.map((signal) => ({
      id: signal.id,
      title: signal.id === 'energy' ? 'Your energy has been lower recently' : `${signal.title} changed recently`,
    }))
    const extraItems = patternEvidence.recurring
      .filter((item) => !['fatigue', 'mood-timing'].includes(item.id))
    const seen = new Set()
    return [...bodyItems, ...extraItems].filter((item) => {
      if (seen.has(item.id)) return false
      seen.add(item.id)
      return true
    }).slice(0, 2)
  }, [signalGroups.changed, patternEvidence.recurring])
  const routeSummary = useMemo(
    () => buildRouteSummary({ dailyLogs: state.dailyLogs, periodLogs: state.periodLogs, result: state.result }),
    [state.dailyLogs, state.periodLogs, state.result],
  )
  const safety = useMemo(() => evaluateSafetyRules({ dailyLogs: state.dailyLogs, now }), [state.dailyLogs, todayKey])
  const moodSafety = safety.mood
  const hasSummary = routeSummary.loggedDays >= ruleValue('gates.defaultCheckIns')
  const flagCount = routeSummary.stage === 'flags' ? routeSummary.flags.length : 0

  // Phase tint variables for the screen (13.2.3)
  const tintStyle = meta
    ? { '--phase-accent': meta.accent, '--phase-soft': meta.soft }
    : { '--phase-accent': 'var(--plum-700)', '--phase-soft': 'var(--lavender-100)' }

  const firstName = state.identity.name?.split(' ')[0] || 'there'
  const greeting = now.getHours() < 12 ? 'Good morning' : now.getHours() < 18 ? 'Good afternoon' : 'Good evening'
  const recentLogs = recentCheckInCount(state.dailyLogs, now)

  return (
    <div className="screen screen--pad-bottom screen--branded home-screen" style={tintStyle}>
      <Masthead
        eyebrow={greeting}
        title={firstName}
        overlap
        above={
          <div className="home-brand-row">
            <span className="masthead__brand"><MaisieLogo size={30} /> Maisie</span>
            <span className="home-week"><strong>{recentLogs}</strong> {recentLogs === 1 ? 'day' : 'days'} logged this week</span>
          </div>
        }
      />

      <section className="home-cycle-row" aria-labelledby="home-cycle-title">
        <div className="home-cycle-row__label">
          <CalendarBlank size={18} weight="duotone" aria-hidden="true" /> My cycle
          <span role="status">{savedPeriodDate === todayKey && saveLabel(syncStatus)}</span>
        </div>
        <h2 id="home-cycle-title">{phaseSubtitle}{showCycleDay && phaseLabel && <small>{phaseLabel}</small>}</h2>
        {phaseDetail && <p>{phaseDetail}</p>}
        {savedPeriodDate === todayKey && periodStartedToday && periodForecast.planningMode === 'needs-length' &&
          <button type="button" className="cycle-length-link" aria-haspopup="dialog"
            onClick={() => setEditingLength(true)}>Add usual cycle length</button>}
        <div className="home-cycle-actions">
          <button type="button" className="btn btn--primary" onClick={() => setEditingPeriod(true)}>
            {periodStartedToday ? 'Update period' : 'Log period'}
          </button>
          <button type="button" className="btn btn--ghost" onClick={() => navigate('/patterns?tab=calendar')}>
            View calendar
          </button>
        </div>
      </section>
      {editingLength && <UsualCycleLength onClose={() => setEditingLength(false)} />}
      {editingPeriod && (
        <PeriodDaySheet dateKey={todayKey} key={`period-${todayKey}`} onClose={() => setEditingPeriod(false)}
          onSave={() => { setSavedPeriodDate(todayKey); setEditingPeriod(false) }} />
      )}

      <FounderHistory />

      <CheckInStart key={todayKey} dateKey={todayKey} log={todayLog} />

      {moodSafety.active && <div style={{ marginTop: 14 }}><MoodSafetyCard /></div>}

      {tip && (
        <section className="home-section" aria-labelledby="home-tip-title">
          <Card accent className="home-tip-card">
            <div className="home-tip-card__heading">
              <h2 id="home-tip-title" className="home-tip-card__headline">{tip.headline || 'Today’s tip'}</h2>
              <InfoButton title="Why this tip?">
                <p>{tip.why || tip.context || (tip.origin === 'predicted-phase'
                  ? 'Maisie picked this tip using your estimated cycle phase. You can turn off phase-based tips in Me under Tips and preferences.'
                  : tip.origin === 'recent-check-in'
                    ? 'Maisie picked this tip based on your recent check-ins.'
                    : 'This is a general suggestion to help you get started.')}</p>
              </InfoButton>
            </div>
            {tipAction && <p className="home-tip-card__text">{tipAction}</p>}
            {signalGroups.changed[0] && (
              <button type="button" className="home-tip-card__link" onClick={() => navigate(`/patterns?tab=signals&signal=${signalGroups.changed[0].id}`)}>
                View recent patterns <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </button>
            )}
          </Card>
        </section>
      )}

      {foodSensitive && <div style={{ marginTop: 10 }}><FoodSupportCard /></div>}

      {attentionItems.length > 0 && (
        <section className="home-section" aria-labelledby="home-attention-title">
          <div className="home-section__heading">
            <h2 id="home-attention-title" className="home-section__title">Worth a closer look</h2>
            {attentionItems.length > 1 && <button type="button" onClick={() => navigate('/patterns?tab=signals')}>View all</button>}
          </div>
          <div className="home-attention-list">
            {attentionItems.map((item) => (
              <button key={item.id} type="button" className="home-attention-row" onClick={() => navigate(`/patterns?tab=signals&signal=${item.id}`)}>
                <strong>{item.title}</strong>
                <ArrowRight size={18} weight="bold" aria-hidden="true" />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="home-section" aria-label="More options">
        <div className="home-task-list">
          <ProgressiveCheckin />
          {features.routeSummary && (
            <button type="button" className="home-route-entry" onClick={() => navigate(hasSummary ? '/route/summary' : '/route')}>
              <span className="home-route-entry__icon"><ClipboardText size={22} weight="duotone" /></span>
              <span>
                <strong>{hasSummary ? 'Review my patterns' : 'Visit prep & care options'}</strong>
                {hasSummary && flagCount > 0 && <small>{flagCount} {flagCount === 1 ? 'item' : 'items'} worth discussing</small>}
              </span>
              <ArrowRight size={19} aria-hidden="true" />
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
