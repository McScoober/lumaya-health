import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, ArrowsOutSimple, CaretRight, ChatCircleText, EyeSlash, Minus, Plus, X } from '@phosphor-icons/react'
import BottomSheet from '../components/BottomSheet.jsx'
import InlineDropdown from '../components/InlineDropdown.jsx'
import { Button, Chip } from '../components/ui.jsx'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import {
  VISIT_QUESTIONS, VISIT_TOPICS, reviseVisitNote, suggestedQuestion, toggleVisitDetail, visitDraft,
  visitLogWindows, visitSelection, visitSymptoms, visitTopicForFocus, withVisitQuestion,
} from '../lib/appointmentNote.js'
import '../styles/appointment.css'

const artwork = {
  cramps: (
    <>
      <g transform="rotate(-12 36 30)">
        <path d="M27 11h18l-2 7q-1 3 3 4 5 2 5 7v17q0 6-6 6H27q-6 0-6-6V29q0-5 5-7 4-1 3-4Z" fill="#ffede3" />
        <path d="M28 16h16M28 27v19m16-19v19M33 12v3m6-3v3" />
        <path d="M36 40c-11-6-6-13 0-8 6-5 11 2 0 8Z" fill="#efb6af" />
      </g>
      <path d="M19 21c-6-5 4-7-1-12m6 5c-4-4 3-6 0-9" />
    </>
  ),
  heavy: (
    <>
      <path d="M35 6C33 17 20 27 20 37a15.5 15.5 0 0 0 31 0C51 27 39 18 35 6Z" fill="#ffe2e5" />
      <path d="M26 35q-1 8 7 10" />
      <path d="M51 8c0 5-2 7-7 8 5 0 7 2 7 7 1-5 3-7 7-7-4-1-6-3-7-8Z" fill="#fff1d8" />
    </>
  ),
  tired: (
    <>
      <path d="M51 36A19 19 0 0 1 30 10a21 21 0 1 0 21 26Z" fill="#fff1c6" />
      <path d="M26 37c2 8 9 10 16 8" />
      <path d="M45 9c0 6-2 9-8 10 6 0 8 2 8 8 1-6 3-8 9-8-6-1-8-4-9-10Z" fill="#fff6e0" />
      <path d="M57 24v6m-3-3h6" />
    </>
  ),
  other: (
    <>
      <path d="M15 29c0-10 9-17 21-17 13 0 21 7 21 17 0 11-8 18-21 18q-4 0-8-1l-11 5 3-10q-5-5-5-12Z" fill="#ecf6ea" />
      <g fill="#593048" stroke="none">
        <circle cx="27" cy="30" r="2.2" /><circle cx="36" cy="30" r="2.2" /><circle cx="45" cy="30" r="2.2" />
      </g>
    </>
  ),
}

function TopicArt({ id }) {
  const fills = { cramps: '#f9dfd3', heavy: '#f4ccda', tired: '#dfd8f4', other: '#cde5d9' }
  return (
    <svg className="appointment-art" viewBox="0 0 72 60" aria-hidden="true">
      <path d="M9 38C6 21 18 8 38 7c17-1 29 11 26 26S50 55 33 54C20 54 11 48 9 38Z" fill={fills[id]} />
      <g fill="none" stroke="#502339" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">{artwork[id]}</g>
    </svg>
  )
}

function Ribbon() {
  return (
    <svg className="appointment-ribbon" viewBox="0 0 169 150" aria-hidden="true">
      <path d="M182 4c-56 15-31 78-85 83-31 3-27-43 2-32 33 12 3 82-82 83" fill="none" stroke="#d4a1b958" strokeWidth="12" strokeLinecap="round" />
      <path d="M80 15q1 14 13 15-12 1-13 14-1-13-13-14 12-1 13-15ZM133 91q0 10 9 11-9 0-9 11-1-11-10-11 9-1 10-11Z" fill="#f8d5cb" />
      <circle cx="107" cy="21" r="2.7" fill="#f5c7db" />
    </svg>
  )
}

// A modal dialog keeps the rest of Maisie (including tabs) out of the
// presentation and its accessibility tree. Hide removes the text entirely.
function ShowNote({ text, onBack }) {
  const dialog = useRef(null)
  const [hidden, setHidden] = useState(false)
  useLayoutEffect(() => {
    const el = dialog.current
    el.showModal()
    return () => el.close()
  }, [])

  return (
    <dialog ref={dialog} className="appointment-display" aria-label={hidden ? 'Hidden' : 'My visit note'}
      onCancel={event => { event.preventDefault(); if (!hidden) onBack() }}>
      {hidden ? (
        <div className="appointment-cover">
          <span>maisie</span>
          <Button type="button" autoFocus onClick={() => setHidden(false)}>Return</Button>
        </div>
      ) : (
        <div className="appointment-reader">
          <header className="appointment-toolbar">
            <button type="button" onClick={onBack}><ArrowLeft size={19} aria-hidden="true" /> Back</button>
            <button type="button" onClick={() => setHidden(true)}><EyeSlash size={20} aria-hidden="true" /> Hide</button>
          </header>
          <blockquote dir="auto">{text}</blockquote>
        </div>
      )}
    </dialog>
  )
}

function QuestionPicker({ topic, current, onChoose, onClose }) {
  const [choice, setChoice] = useState(current)
  const questions = [...new Set([topic.question, ...VISIT_QUESTIONS].filter(Boolean))]
  return (
    <BottomSheet title="What would you like to ask?" onClose={onClose}>
      <div className="appointment-questions">
        {questions.map(question => (
          <Chip key={question} selected={choice === question} onClick={() => setChoice(question)}>{question}</Chip>
        ))}
      </div>
      <Button type="button" block disabled={!choice || choice === current} onClick={() => onChoose(choice)}>
        Use this question
      </Button>
    </BottomSheet>
  )
}

function toggleName(names, name) {
  return names.includes(name) ? names.filter(item => item !== name) : [...names, name]
}

function SymptomChoices({ names, selected, cards = [], onToggle }) {
  return (
    <div className="appointment-symptoms">
      {names.map(name => {
        const count = cards.find(card => card.name === name)?.dates.length
        return (
          <Chip key={name} selected={selected.includes(name)} onClick={() => onToggle(name)}>
            {name}{count > 0 && <small>{count} {count === 1 ? 'day' : 'days'}</small>}
          </Chip>
        )
      })}
    </div>
  )
}

function SymptomSheet({ initial, cards, rangeLabel, editing = false, onApply, onClose }) {
  const [names, setNames] = useState(initial)
  const recorded = cards.map(card => card.name)
  const rest = visitSymptoms.filter(name => !recorded.includes(name))
  const toggle = name => setNames(current => toggleName(current, name))
  const action = editing ? 'Update note' : 'Use selection'
  return (
    <BottomSheet title="Choose symptoms" onClose={onClose}>
      {recorded.length > 0 && (
        <>
          <h3 className="visit-choice-label">From check-ins · {rangeLabel}</h3>
          <SymptomChoices names={recorded} selected={names} cards={cards} onToggle={toggle} />
        </>
      )}
      {rest.length > 0 && (
        <>
          <h3 className="visit-choice-label">{recorded.length ? 'Other symptoms' : 'Choose as many as you like'}</h3>
          <SymptomChoices names={rest} selected={names} onToggle={toggle} />
        </>
      )}
      <div className="bottom-sheet__actions">
        <Button type="button" block disabled={!initial.length && !names.length} onClick={() => onApply(names)}>
          {names.length ? `${action} (${names.length})` : initial.length ? 'Remove symptoms' : action}
        </Button>
      </div>
    </BottomSheet>
  )
}

// One temporary note per appointment. Raw check-ins, dates and private log
// text stay out of the note. Only the selected day counts can be included.
export default function Appointment({ focusId, fromLog, dailyLogs, periodLogs, renderTools }) {
  const navigate = useNavigate()
  const start = fromLog || visitTopicForFocus(focusId)
  const [step, setStep] = useState(start ? 'edit' : 'pick')
  const [showing, setShowing] = useState(false)
  const [sheet, setSheet] = useState(null)
  const [source, setSource] = useState('topics')
  const [range, setRange] = useState(fromLog?.range || '30')
  const [names, setNames] = useState(() => start?.symptom ? [start.symptom] : [])
  const screen = useRef(null)
  const heading = useRef(null)
  const extraChoices = useRef(null)
  const today = dateKeyLocal()
  const windows = useMemo(() => visitLogWindows({ dailyLogs, periodLogs }, today), [dailyLogs, periodLogs, today])
  const currentWindow = windows.find(item => item.value === range)
  const selectedWindow = currentWindow || windows[0]
  const cards = currentWindow?.cards || []
  const [note, setNote] = useState(() => {
    const topic = visitSelection(names, cards, range)
    if (fromLog) topic.detail = fromLog.detail
    return { topic, text: start ? visitDraft(start, start.detail) : null }
  })
  const { topic, text } = note
  const draft = text ?? ''
  const detail = topic.detail
  const included = Boolean(detail && draft.includes(detail))
  const question = suggestedQuestion(topic, draft)

  useLayoutEffect(() => {
    screen.current?.scrollTo({ top: 0 })
    heading.current?.focus({ preventScroll: true })
  }, [step])

  useLayoutEffect(() => {
    if (step === 'pick' && !sheet) extraChoices.current?.scrollIntoView({ block: 'nearest' })
  }, [sheet, step])

  function updateDraft(text) {
    // A rewritten opening is now personal text. Future selections must
    // never reconstruct or delete the wording the user replaced.
    if (topic.starter && !text.includes(topic.starter) && !(detail && text.includes(detail))) {
      setNames([])
      setNote({ topic: visitSelection([]), text })
      return
    }
    setNote(current => ({ ...current, text }))
  }

  function applySymptoms(nextNames, withCounts, period = { value: range, cards }) {
    const next = visitSelection(nextNames, period.cards, period.value)
    const unchanged = next.detail === topic.detail && next.starter === topic.starter
    const revised = unchanged && text !== null ? text : reviseVisitNote(text, topic, next, withCounts)
    setNote({ topic: next, text: revised })
    setNames(nextNames)
    setRange(period.value)
    setSheet(null)
    setStep('edit')
  }

  function goBack() {
    if (fromLog) navigate(-1)
    else if (step === 'edit') setStep('pick')
    else if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/route', { replace: true })
  }

  if (step === 'tools') return renderTools(() => setStep('pick'))
  const editing = step === 'edit'
  const fromCheckins = source === 'checkins' && Boolean(selectedWindow)
  const canResume = !topic.symptoms.length && draft.trim()
  const extraPicks = names.filter(name => fromCheckins
    ? !selectedWindow.cards.some(card => card.name === name)
    : !VISIT_TOPICS.some(item => item.symptom === name))
  function toggleSymptom(name) {
    setNames(current => toggleName(current, name))
  }
  return (
    <div className="screen appointment-screen" ref={screen}>
      <header className="appointment-lead">
        <div className="appointment-wrap">
          <Ribbon />
          <div className="appointment-toolbar">
            <button type="button" className="appointment-back" aria-label="Go back" onClick={goBack}><ArrowLeft size={21} aria-hidden="true" /></button>
            <span className="appointment-kicker">My appointment</span>
            {!editing && (
              <button type="button" onClick={() => setStep('tools')}>Visit tools <CaretRight size={15} weight="bold" aria-hidden="true" /></button>
            )}
          </div>
          <h1 id="appointment-heading" ref={heading} tabIndex={-1}>{editing ? 'Edit your note' : 'What’s on your mind?'}</h1>
        </div>
      </header>

      {editing ? (
        <div className="appointment-wrap appointment-content">
          <textarea className="appointment-draft" aria-labelledby="appointment-heading" dir="auto" rows={5}
            placeholder="I’d like to talk about…" autoComplete="off" value={draft}
            onChange={event => updateDraft(event.target.value)} />
          <button type="button" className="appointment-add-symptoms" aria-haspopup="dialog" onClick={() => setSheet('symptoms')}>
            <Plus size={18} weight="bold" aria-hidden="true" /> Add symptoms
          </button>
          <div className="appointment-actions">
            {detail && (
              <Button type="button" variant="soft" className="appointment-log" aria-pressed={included}
                onClick={() => updateDraft(toggleVisitDetail(topic, draft, detail))}>
                {included ? <Minus size={17} aria-hidden="true" /> : <Plus size={17} aria-hidden="true" />}
                {included ? (topic.count > 1 ? 'Remove counts' : 'Remove count') : 'Add from log'}
              </Button>
            )}
            <Button type="button" variant="ghost" aria-haspopup="dialog" onClick={() => setSheet('questions')}>
              <ChatCircleText size={18} aria-hidden="true" /> {question ? 'Change question' : 'Add a question'}
            </Button>
          </div>
          <Button type="button" block disabled={!draft.trim()} onClick={() => setShowing(true)}>
            <ArrowsOutSimple size={20} aria-hidden="true" /> Show full screen
          </Button>
          <p className="appointment-privacy">Your draft clears when you leave.</p>
          {sheet === 'symptoms' && (
            <SymptomSheet editing initial={names} cards={cards} rangeLabel={currentWindow?.label}
              onClose={() => setSheet(null)} onApply={next => applySymptoms(next, included)} />
          )}
          {sheet === 'questions' && (
            <QuestionPicker topic={topic} current={question} onClose={() => setSheet(null)}
              onChoose={next => {
                updateDraft(withVisitQuestion(topic, draft, next))
                setSheet(null)
              }} />
          )}
          {showing && <ShowNote text={draft.trim()} onBack={() => setShowing(false)} />}
        </div>
      ) : (
        <div className="appointment-wrap appointment-content">
          {selectedWindow && (
            <div className="appointment-source" role="group" aria-label="Start a note">
              <button type="button" aria-pressed={!fromCheckins} onClick={() => setSource('topics')}>Pick one or more</button>
              <button type="button" aria-pressed={Boolean(fromCheckins)} onClick={() => setSource('checkins')}>From check-ins</button>
            </div>
          )}
          {fromCheckins ? (
            <div className="appointment-logged">
              <div className="symptom-controls">
                <h2>Choose symptoms</h2>
                {windows.length > 1 ? (
                  <InlineDropdown value={selectedWindow.value} options={windows}
                    onChange={value => setRange(value)} />
                ) : <span>{selectedWindow.label}</span>}
              </div>
              <SymptomChoices names={selectedWindow.cards.map(card => card.name)}
                selected={names} cards={selectedWindow.cards} onToggle={toggleSymptom} />
            </div>
          ) : (
            <div className="appointment-topics" role="group" aria-labelledby="appointment-heading">
              {VISIT_TOPICS.map(item => !item.symptom ? (
                <button type="button" className="chip" key={item.id} aria-haspopup="dialog" onClick={() => setSheet('symptoms')}>
                  <TopicArt id={item.id} /><span>{item.label}</span>
                </button>
              ) : (
                <Chip key={item.id} selected={names.includes(item.symptom)} onClick={() => toggleSymptom(item.symptom)}>
                  <TopicArt id={item.id} />
                  <span>{item.label}</span>
                </Chip>
              ))}
            </div>
          )}
          {extraPicks.length > 0 && (
            <div ref={extraChoices} className="appointment-extra-picks" aria-label="Other selections" role="group">
              {extraPicks.map(name => (
                <button type="button" key={name} aria-label={`Remove ${name}`} onClick={() => toggleSymptom(name)}>
                  {name}<X size={14} weight="bold" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          {sheet === 'symptoms' && (
            <SymptomSheet initial={names} cards={cards} rangeLabel={currentWindow?.label}
              onClose={() => setSheet(null)} onApply={next => {
                setNames(next)
                setSheet(null)
              }} />
          )}
          <div className="appointment-start">
            <Button type="button" block
              onClick={() => applySymptoms(names, fromCheckins, fromCheckins ? selectedWindow : undefined)}>
              {names.length ? `Preview my note (${names.length})` : canResume ? 'Continue my note' : 'Write my own note'}
              <ArrowRight size={20} aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
