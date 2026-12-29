import { useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookOpen, CaretRight, ClipboardText, NotePencil, Plus } from '@phosphor-icons/react'
import BottomSheet from '../components/BottomSheet.jsx'
import ObservationPicker from '../components/ObservationPicker.jsx'
import { visibleLearnArticles } from '../content/learn/articles.js'
import { periodDate } from '../engine/cycleHistory.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { visitTopicForObservation } from '../lib/appointmentNote.js'
import { observationRanges, symptomObservations } from '../lib/symptomObservations.js'
import { useStore } from '../state/store.jsx'
import '../styles/symptom-overview.css'

const guideSlugs = {
  Cramps: 'painful-periods',
  'Heavy flow': 'heavy-periods',
  'Skin breakout': 'acne-hair-hormones',
  'Low energy or fatigue': 'sleep-and-pain',
  'Sleep trouble': 'sleep-and-pain',
  Pain: 'sleep-and-pain',
}

function CheckinLink({ date, today, compact = false }) {
  const label = periodDate(date, !compact || date.slice(0, 4) !== today.slice(0, 4))
  return (
    <Link to={`/log?date=${date}`} state={{ fromSymptoms: true }}
      aria-label={`View entry for ${periodDate(date, true)}`}
      className={compact ? 'symptom-day' : 'symptom-link'}>
      {label}<CaretRight size={16} aria-hidden="true" />
    </Link>
  )
}

function ObservationDetails({ card, today, range, guides }) {
  const { setPendingTopic } = useOutletContext()
  const navigate = useNavigate()
  const [showDates, setShowDates] = useState(false)
  const guide = guides.find(item => item.slug === guideSlugs[card.name])
  const count = card.dates.length

  function makeNote() {
    setPendingTopic(visitTopicForObservation(card, range))
    navigate('/route/talk')
  }

  return (
    <>
      <div className="observation-dates">
        <span>{count > 2 ? 'Recent check-ins' : count === 1 ? 'View check-in' : 'View check-ins'}</span>
        {count > 2 && (
          <button type="button" aria-haspopup="dialog" onClick={() => setShowDates(true)}>
            All {count} dates <CaretRight size={15} weight="bold" aria-hidden="true" />
          </button>
        )}
      </div>
      <div className="observation-entries">
        {card.dates.slice(0, 2).map(date => <CheckinLink date={date} key={date} today={today} compact />)}
      </div>
      {card.name !== 'Check-ins' && (
        <button type="button" className="btn btn--primary btn--block observation-note" onClick={makeNote}>
          <NotePencil size={20} aria-hidden="true" />Make a visit note
        </button>
      )}
      {guide && (
        <Link className="observation-guide" to={`/learn/${guide.slug}`}>
          <BookOpen size={18} aria-hidden="true" />{guide.supportLabel}<CaretRight size={15} aria-hidden="true" />
        </Link>
      )}
      {showDates && (
        <BottomSheet title={card.name} eyebrow={`${count} days logged`} onClose={() => setShowDates(false)}>
          {card.dates.map(date => <CheckinLink key={date} date={date} today={today} />)}
        </BottomSheet>
      )}
    </>
  )
}

export default function SymptomOverview() {
  const { state } = useStore()
  const location = useLocation()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const [showGuides, setShowGuides] = useState(false)
  const range = observationRanges.find(item => item.value === params.get('range'))?.value || '30'
  const today = dateKeyLocal()
  const cards = useMemo(() => symptomObservations(state, range, today), [state.dailyLogs, state.periodLogs, range, today])
  const guides = visibleLearnArticles(state).filter(item => item.supportLabel)
  // Remember a position, never the symptom itself, when returning from a note or a check-in.
  const openIndex = location.state?.symptomIndex ?? (cards.length === 1 ? 0 : -1)

  function changeRange(value) {
    const next = new URLSearchParams(params)
    next.set('range', value)
    const name = cards[openIndex]?.name
    const keep = name ? symptomObservations(state, value, today).findIndex(item => item.name === name) : -1
    setParams(next, { replace: true, state: keep < 0 ? null : { symptomIndex: keep } })
  }

  function toggle(index) {
    navigate(location.pathname + location.search, {
      replace: true, preventScrollReset: true, state: { ...location.state, symptomIndex: index },
    })
  }

  return (
    <div className="screen screen--branded symptom-overview">
      <header className="masthead symptom-overview__head">
        <div>
          <button type="button" onClick={() => window.history.state?.idx > 0 ? navigate(-1) : navigate('/route', { replace: true })} aria-label="Go back">
            <ArrowLeft size={21} aria-hidden="true" />
          </button>
          My symptoms
        </div>
        <h1>What I’ve noticed</h1>
      </header>
      <ObservationPicker cards={cards} range={range} onRangeChange={changeRange} openIndex={openIndex} onToggle={toggle}>
        {card => <ObservationDetails card={card} today={today} range={range} guides={guides} />}
      </ObservationPicker>
      {(!cards.length || cards[0].name === 'Check-ins') && (
        <Link className="btn btn--primary btn--block symptom-add" to="/log" state={{ fromSymptoms: true }}>
          <Plus size={20} aria-hidden="true" />Add a check-in
        </Link>
      )}
      <div className="symptom-links">
        <button type="button" className="symptom-link" aria-haspopup="dialog" onClick={() => setShowGuides(true)}>
          <BookOpen size={22} aria-hidden="true" />Symptom guides<CaretRight size={18} aria-hidden="true" />
        </button>
        <Link className="symptom-link" to={`/route/summary?range=${range}`}>
          <ClipboardText size={22} aria-hidden="true" />See my full summary<CaretRight size={18} aria-hidden="true" />
        </Link>
      </div>
      {showGuides && (
        <BottomSheet title="Symptom guides" onClose={() => setShowGuides(false)}>
          {guides.map(item => (
            <Link key={item.slug} className="symptom-link" to={`/learn/${item.slug}`}>
              {item.supportLabel}<ArrowRight size={18} aria-hidden="true" />
            </Link>
          ))}
        </BottomSheet>
      )}
    </div>
  )
}
