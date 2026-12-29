import { useState, useMemo, useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useStore } from '../state/store.jsx'
import CycleMasthead from '../components/CycleMasthead.jsx'
import CycleHistory from '../components/CycleHistory.jsx'
import CycleCalendar from '../components/CycleCalendar.jsx'
import { calendarCell, calendarDate, selectedPosition } from '../lib/calendar.js'
import { visitSummaryText } from '../engine/doctorSummary.js'
import { buildPatternEvidence, buildRouteSignals } from '../engine/patternInsights.js'
import { CalendarBlank, CaretDown, CaretRight, ChartLineUp } from '@phosphor-icons/react'
import BodyPatterns from '../components/BodyPatterns.jsx'
import PatternsSupport, { PatternAlerts } from '../components/PatternsSupport.jsx'
import ObservationDetailSheet from '../components/ObservationDetailSheet.jsx'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { patternWindow } from '../lib/bodyPatterns.js'
import useCycleRecords from '../lib/useCycleRecords.js'

const SIGNAL_REVIEW_SECTIONS = {
  'HMB-01': 'bleeding',
  'HMB-02': 'bleeding',
  'PAIN-01': 'pain',
  'HORM-01': 'skin-body',
  'STOP-01': 'background',
}

export default function Patterns({ initialTab }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams, setSearchParams] = useSearchParams()
  const { state, dispatch, periodForecast,
    cycleHistory: history, cyclePosition: position } = useStore()

  // Tab State: 'calendar' | 'signals'
  const tabFromUrl = searchParams.get('tab')
  const signalFromUrl = searchParams.get('signal')
  const [activeTab, setActiveTab] = useState(tabFromUrl || initialTab || 'calendar')
  const [mode, setMode] = useState('30')
  const [cycleStart, setCycleStart] = useState(null)
  const [calendarKey, setCalendarKey] = useState(location.state?.calendarDay || null)
  const screenRef = useRef(null)
  const revealDate = useRef(false)
  const [editDates, setEditDates] = useState(false)

  function openCalendarDate(key, edit = false) {
    setCalendarKey(key)
    revealDate.current = true
    handleTabChange('calendar')
    setEditDates(edit)
  }

  useLayoutEffect(() => {
    if (activeTab !== 'calendar' || !revealDate.current) return
    revealDate.current = false
    const card = screenRef.current?.querySelector('.calendar-card')
    card?.querySelector('[aria-pressed="true"].cal__date')?.focus({ preventScroll: true })
    card?.scrollIntoView({ block: 'start' })
  }, [activeTab])

  function reviewSignalAnswers(signal) {
    const sectionId = SIGNAL_REVIEW_SECTIONS[signal.id]
    if (sectionId) {
      const screen = document.querySelector('.screen')
      navigate('/me/health-background', {
        state: {
          from: 'patterns',
          sectionId,
          returnScrollTop: screen?.scrollTop ?? window.scrollY,
          returnFocusId: `signal-review-${signal.id}`,
        },
      })
      return
    }
    navigate('/checkin?from=patterns')
  }

  useLayoutEffect(() => {
    const scrollTop = location.state?.restoreScrollTop
    if (!Number.isFinite(scrollTop)) return undefined

    let secondFrame
    const firstFrame = window.requestAnimationFrame(() => {
      secondFrame = window.requestAnimationFrame(() => {
        const screen = document.querySelector('.screen')
        if (screen) screen.scrollTop = scrollTop
        else window.scrollTo({ top: scrollTop })
        if (location.state?.restoreFocusId) {
          document.getElementById(location.state.restoreFocusId)?.focus({ preventScroll: true })
        }
      })
    })

    return () => {
      window.cancelAnimationFrame(firstFrame)
      if (secondFrame) window.cancelAnimationFrame(secondFrame)
    }
  }, [location.key, location.state])

  // Sync tab with URL
  useEffect(() => {
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl)
    }
  }, [tabFromUrl])

  const handleTabChange = (newTab) => {
    if (newTab !== activeTab && screenRef.current) screenRef.current.scrollTop = 0
    setEditDates(false)
    setActiveTab(newTab)
    setSearchParams({ tab: newTab }, { replace: true })
  }

  const now = new Date()
  const todayKey = dateKeyLocal(now)
  const selectedDateKey = activeTab === 'calendar' && calendarKey ? calendarKey : todayKey
  const selected = calendarCell(selectedDateKey, todayKey, state, periodForecast)
  const displayed = selectedPosition(selected, history, position)

  function editCheckin(key) {
    const restore = { calendarDay: key, restoreScrollTop: screenRef.current?.scrollTop || 0 }
    navigate(location.pathname + location.search, { replace: true, state: restore })
    navigate(`/log?date=${key}&from=patterns`, { state: { fromCalendar: true } })
  }

  const patternEvidence = useMemo(
    () => buildPatternEvidence(state.dailyLogs, state.periodLogs, now, 30),
    [state.dailyLogs, state.periodLogs, todayKey],
  )
  const range = useMemo(() => patternWindow(mode, todayKey, history, cycleStart),
    [mode, todayKey, history, cycleStart])
  const records = useCycleRecords(activeTab === 'signals' ? range?.from : null, range?.to)
  const repeatedPatterns = useMemo(() => {
    if (!range || records.status !== 'ready' || activeTab !== 'signals') return []
    const evidence = mode === '30' ? patternEvidence
      : buildPatternEvidence(state.dailyLogs, state.periodLogs, calendarDate(range.to), range.days)
    return evidence.recurring.filter(item => item.id !== 'fatigue')
  }, [range, records.status, activeTab, mode, patternEvidence, state.dailyLogs, state.periodLogs])
  // Care flags and the doctor report use the same fixed window as before.
  const routeSignals = useMemo(
    () => buildRouteSignals(state.result, patternEvidence),
    [state.result, patternEvidence],
  )
  const summaryDays = mode === '30' ? 30 : 90
  const urgentSignals = routeSignals.filter(signal => signal.displaySeverity === 'URGENT')
  const otherSignals = routeSignals.filter(signal => signal.displaySeverity !== 'URGENT')

  useEffect(() => {
    if (activeTab !== 'signals' || !signalFromUrl) return
    const bodyIds = new Set(['energy', 'mood', 'sleep', 'skin'])
    const targetId = bodyIds.has(signalFromUrl) ? `body-signal-${signalFromUrl}` : `pattern-${signalFromUrl}`
    const timer = window.setTimeout(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80)
    return () => window.clearTimeout(timer)
  }, [activeTab, signalFromUrl])

  const selectedObservationIds = state.routePreferences?.selectedObservations || []
  const selectedObservationDetail = repeatedPatterns.find((item) => item.id === signalFromUrl)

  function openObservation(id) {
    const next = new URLSearchParams(searchParams)
    next.set('tab', 'signals')
    next.set('signal', id)
    setSearchParams(next, { replace: true })
  }

  function closeObservation() {
    const next = new URLSearchParams(searchParams)
    next.delete('signal')
    next.set('tab', 'signals')
    setSearchParams(next, { replace: true })
  }

  function toggleVisitObservation(id) {
    const selected = selectedObservationIds.includes(id)
    dispatch({
      type: 'SET_ROUTE_PREFERENCES',
      payload: {
        selectedObservations: selected
          ? selectedObservationIds.filter((item) => item !== id)
          : [...selectedObservationIds, id],
      },
    })
  }

  const doctorReportText = useMemo(
    () => visitSummaryText(state, routeSignals, now),
    [state.identity, state.routePreferences, state.dailyLogs, state.result, routeSignals, todayKey],
  )

  return (
    <div ref={screenRef} className="screen screen--pad-bottom screen--branded patterns-screen">
      <CycleMasthead position={displayed} selectedDate={selectedDateKey} today={todayKey} />

      {/* Main Top Segmented Control — Easily switches between Calendar and Body Signals */}
      <div className="patterns-tabs">
        <button
          id="patterns-tab-calendar"
          type="button"
          onClick={() => handleTabChange('calendar')}
          aria-pressed={activeTab === 'calendar'}
        >
          <CalendarBlank size={17} weight="bold" aria-hidden="true" />
          Calendar
        </button>
        <button
          id="patterns-tab-signals"
          type="button"
          onClick={() => handleTabChange('signals')}
          aria-pressed={activeTab === 'signals'}
        >
          <ChartLineUp size={17} weight="bold" aria-hidden="true" />
          Patterns
        </button>
      </div>

      {activeTab === 'calendar' && (
        <div style={{ animation: 'fadeIn 0.2s ease' }}>
          <CycleCalendar today={todayKey} selected={selected} position={displayed}
            onSelect={key => setCalendarKey(key === todayKey ? null : key)} onCheckin={() => editCheckin(selectedDateKey)}
            startEditing={editDates} />
        </div>
      )}

      {activeTab === 'signals' && (
        <div className="patterns-content">
          <PatternAlerts signals={urgentSignals} onReview={reviewSignalAnswers} />
          {history.current && <CycleHistory history={history} today={todayKey} onOpenCalendar={openCalendarDate} />}
          <BodyPatterns mode={mode} onMode={setMode} range={range} onCycle={setCycleStart}
            today={todayKey} records={records} onOpenCalendar={openCalendarDate} onCheckin={editCheckin}>
            {repeatedPatterns.length > 0 && (
              <details className="pattern-observations">
                <summary>Repeated patterns <span>{repeatedPatterns.length}</span>
                  <CaretDown size={16} weight="bold" aria-hidden="true" />
                </summary>
                {repeatedPatterns.map(item => (
                  <button className="cycle-list-row" type="button" key={item.id}
                    id={`pattern-${item.id}`} onClick={() => openObservation(item.id)}>
                    <span>{item.title}{selectedObservationIds.includes(item.id) && <small>Added to visit</small>}</span>
                    <CaretRight size={16} weight="bold" aria-hidden="true" />
                  </button>
                ))}
              </details>
            )}
          </BodyPatterns>
          <PatternAlerts signals={otherSignals} onReview={reviewSignalAnswers} />
          <PatternsSupport guest={!state.accountId} summaryDays={summaryDays} visitSummary={doctorReportText} />
          {selectedObservationDetail && (
            <ObservationDetailSheet
              observation={selectedObservationDetail}
              selected={selectedObservationIds.includes(selectedObservationDetail.id)}
              onToggleSelected={() => toggleVisitObservation(selectedObservationDetail.id)}
              summaryDays={summaryDays}
              onReviewSummary={() => navigate(`/route/summary?range=${summaryDays}&focus=${selectedObservationDetail.id}`)}
              onPrepare={() => navigate(`/route/talk?focus=${selectedObservationDetail.id}`)}
              onOpenCalendar={openCalendarDate}
              onClose={closeObservation}
            />
          )}
        </div>
      )}
    </div>
  )
}
