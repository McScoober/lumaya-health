import { useState } from 'react'
import { ArrowRight, CaretRight, PencilSimple } from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { cycleDates, cycleEntries, periodDate } from '../engine/cycleHistory.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { forecastCycleKey } from '../engine/periodForecast.js'
import { periodLinkForDate } from '../engine/periodLinks.js'
import useCycleRecords from '../lib/useCycleRecords.js'
import { moodFromLog } from '../lib/dailyMood.js'
import BottomSheet from './BottomSheet.jsx'
import InfoButton from './InfoButton.jsx'
import PeriodDaySheet from './PeriodDaySheet.jsx'

function lengthLabel(days) {
  return `${days} ${days === 1 ? 'day' : 'days'}`
}

function logSummary(log) {
  const mood = moodFromLog(log)
  return [
    mood?.label,
    typeof log.pain === 'number' && `Pain ${log.pain}/10`,
    ...(log.symptoms || []),
    typeof log.energy === 'number' && `Energy ${log.energy}/5`,
    /\d/.test(log.sleepHours) && `${log.sleepHours} hours of sleep`,
  ].filter(Boolean).join(' · ') || 'View check-in'
}

function CycleReview({ cycle, onBack, onClose, onOpenCalendar }) {
  const { state, dispatch } = useStore()
  const [editingStart, setEditingStart] = useState(false)
  const { status, retry } = useCycleRecords(cycle.from, cycle.to)
  const { bleeding, checkins } = cycleEntries(cycle, state.periodLogs, state.dailyLogs)
  const exclusions = state.profile.excludedForecastCycles || []
  const key = forecastCycleKey(cycle)
  const included = !exclusions.includes(key)
  const nearby = periodLinkForDate(state.periodLogs, cycle.to)
  function toggleForecast() {
    dispatch({ type: 'SET_PROFILE', payload: {
      excludedForecastCycles: included ? [...exclusions, key] : exclusions.filter(id => id !== key),
    } })
  }
  if (editingStart) return <PeriodDaySheet dateKey={cycle.to} onClose={() => setEditingStart(false)} onSave={onClose} />
  return (
    <BottomSheet eyebrow={`Recorded cycle · ${cycle.from.slice(0, 4)}`} title={cycleDates(cycle)}
      onClose={onClose} onBack={onBack} backLabel="Back to cycle history">
      <p className="cycle-summary"><strong>{lengthLabel(cycle.days)}</strong> between recorded starts.</p>
      <div className="profile-toggle-row cycle-forecast-toggle">
        <div><strong>Use for estimates</strong>
          <span aria-live="polite">{included ? 'Turn off to skip this cycle and keep its dates.' : 'Excluded from estimates. Your dates are still saved.'}</span>
        </div>
        <button type="button" className="profile-switch" role="switch" aria-label="Use for estimates"
          aria-checked={included} onClick={toggleForecast}><span /></button>
      </div>
      {status === 'loading' && <p role="status">Loading saved days…</p>}
      {status === 'error' && (
        <div role="alert">
          <p>We couldn’t load these dates.</p>
          <button className="btn btn--ghost" type="button" onClick={retry}>Try again</button>
        </div>
      )}
      {status === 'ready' && (
        <>
          {nearby && <button type="button" className="cycle-list-row" onClick={() => setEditingStart(true)}>
            <span>Edit period start for {periodDate(cycle.to)}</span>
            <CaretRight size={16} aria-hidden="true" />
          </button>}
          <section className="cycle-review">
            <h3>Period days logged</h3>
            <div className="cycle-recorded-days">
              {bleeding.length ? bleeding.map((key) => (
                <button type="button" key={key} onClick={() => onOpenCalendar(key)}>
                  {periodDate(key)}{state.periodLogs[key].flow && <small>{state.periodLogs[key].flow}</small>}
                </button>
              )) : <p className="cycle-note">No individual dates available.</p>}
            </div>
          </section>
          <section className="cycle-review">
            <h3>Check-ins{checkins.length > 0 && ` · ${checkins.length}`}</h3>
            {checkins.length ? checkins.map((key) => (
              <button className="cycle-list-row" type="button" key={key} onClick={() => onOpenCalendar(key)}>
                <span>{periodDate(key)}<small>{logSummary(state.dailyLogs[key])}</small></span>
                <CaretRight size={16} aria-hidden="true" />
              </button>
            )) : <p className="cycle-note">No check-ins saved during this cycle.</p>}
          </section>
          <div className="bottom-sheet__actions">
            <button className="btn btn--primary btn--block" type="button" onClick={() => onOpenCalendar(cycle.from, true)}>
              <PencilSimple size={17} aria-hidden="true" /> Edit dates
            </button>
          </div>
        </>
      )}
    </BottomSheet>
  )
}

export function CycleHistorySheet({ history, onOpenCalendar, onClose, initialCycle, reviewing = false }) {
  const { state } = useStore()
  const [review, setReview] = useState(initialCycle)
  const { intervals, current } = history
  const exclusions = state.profile.excludedForecastCycles || []
  if (review) return <CycleReview cycle={review} onBack={initialCycle ? undefined : () => setReview(null)}
    onClose={onClose} onOpenCalendar={onOpenCalendar} />
  return (
    <BottomSheet eyebrow={reviewing ? 'Period estimates' : 'Newest first'}
      title={reviewing ? 'Review dates' : 'Cycle history'} onClose={onClose}>
      {reviewing && intervals.length > 0 && <p className="cycle-summary">Tap a cycle to check its dates or leave it out of estimates.</p>}
      {current && (
        <div className="cycle-current">
          <div><strong>This cycle</strong><small>Started {periodDate(current.start, true)}</small></div>
          <strong>Day {current.day}</strong>
        </div>
      )}
      {[...intervals].reverse().map(row => (
        <button type="button" key={row.from} className="cycle-list-row" onClick={() => setReview(row)}>
          <span>{cycleDates(row, true)}
            {exclusions.includes(forecastCycleKey(row)) && <small>Excluded from estimates</small>}
          </span>
          <strong>{lengthLabel(row.days)}</strong>
          <CaretRight size={15} aria-hidden="true" />
        </button>
      ))}
      {reviewing && <div className="bottom-sheet__actions">
        <button type="button" className="btn btn--primary" onClick={() => onOpenCalendar(dateKeyLocal(), true)}>
          <PencilSimple size={17} aria-hidden="true" /> Edit period dates
        </button>
      </div>}
    </BottomSheet>
  )
}

export default function CycleHistory({ history, today, onOpenCalendar }) {
  const [historyOpen, setHistoryOpen] = useState(false)
  const [review, setReview] = useState(null)
  const { intervals } = history
  const recent = intervals.slice(-3)
  const days = recent.map((row) => row.days)
  const low = days.length ? Math.min(...days) : 0
  const high = days.length ? Math.max(...days) : 0
  const scale = Math.ceil(high / 5) * 5
  const range = low === high ? lengthLabel(low) : `${low}–${high} days`
  function close() {
    setReview(null)
    setHistoryOpen(false)
  }

  return (
    <section className="cycle-history" aria-labelledby="cycle-length-title">
      <div className="cycle-history__heading">
        <h2 id="cycle-length-title">{recent.length === 0 ? 'Your cycles'
          : recent.length === 1 ? 'Last cycle' : `Last ${recent.length} cycles`}</h2>
        {recent.length > 0 && <span className="cycle-history__range">{range}</span>}
        <InfoButton title="How cycle length works">
          <p>A cycle runs from the first day of one period to the day before the next. Each bar shows the days between two recorded starts.</p>
          <p>Missing a start can make a cycle look longer. Your current cycle stays separate until you log the next start.</p>
        </InfoButton>
      </div>
      {recent.length > 0 && (
        <div className="cycle-bars">
          {recent.map(row => (
            <button type="button" className="cycle-bar" key={row.from} onClick={() => setReview(row)}
              aria-label={`Review cycle from ${periodDate(row.from, true)} to ${periodDate(row.to, true)}, ${lengthLabel(row.days)}`}>
              <span className="cycle-bar__date">{periodDate(row.from)} – {periodDate(row.to)}</span>
              <span className="cycle-bar__track" aria-hidden="true"><span style={{ width: `${row.days / scale * 100}%` }} /></span>
              <strong>{row.days}</strong>
              <CaretRight size={14} weight="bold" aria-hidden="true" />
            </button>
          ))}
        </div>
      )}
      <button className="cycle-history__open" type="button"
        onClick={() => recent.length ? setHistoryOpen(true) : onOpenCalendar(today, true)}>
        {recent.length ? 'All cycle history' : 'Add period dates'} <ArrowRight size={17} weight="bold" aria-hidden="true" />
      </button>
      {(review || historyOpen) && <CycleHistorySheet history={history} initialCycle={review}
        onClose={close} onOpenCalendar={onOpenCalendar} />}
    </section>
  )
}
