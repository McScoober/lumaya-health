import { useLayoutEffect, useRef, useState } from 'react'
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  ArrowUpRight, CaretDown, ChatCircleText, Minus,
  MoonStars, PersonSimple, PlayCircle, Plus, Sparkle, Target,
} from '@phosphor-icons/react'
import ActivityLink from '../components/ActivityLink.jsx'
import BottomSheet from '../components/BottomSheet.jsx'
import GuideIllustration from '../components/GuideIllustration.jsx'
import Masthead from '../components/Masthead.jsx'
import { VisualSheet } from '../components/VisualGuide.jsx'
import { QUICK_GUIDES } from '../content/learn/quickGuides.js'
import { VISUAL_GUIDES } from '../content/learn/visualGuides.js'
import useSavedVisuals from '../lib/useSavedVisuals.js'
import { RelatedGuide } from './Learn.jsx'

const notes = {
  periods: {
    label: 'Ask for a pad',
    title: 'At school',
    text: 'I got my period. Could I please go to the washroom and get a pad?',
  },
  body: {
    label: 'Ask in private',
    title: 'A private question',
    text: 'Can we talk somewhere private? I have a question about how my body is changing.',
  },
}

function TopicActions({ topic }) {
  const [panel, setPanel] = useState(null)
  const bookmarks = useSavedVisuals()
  const close = () => setPanel(null)
  const note = notes[topic]
  return (
    <>
      <div className="guide-actions">
        <button type="button" aria-haspopup="dialog" onClick={() => setPanel('visual')}>
          <PlayCircle size={19} aria-hidden="true" />{VISUAL_GUIDES[topic].shortcut}
        </button>
        {note && <button type="button" aria-haspopup="dialog" onClick={() => setPanel('note')}>
          <ChatCircleText size={18} aria-hidden="true" />{note.label}
        </button>}
        {topic === 'skin' && <button type="button" aria-haspopup="dialog" onClick={() => setPanel('care')}>
          <Sparkle size={18} aria-hidden="true" />Breakout care
        </button>}
        {topic === 'tiredness' && <>
          <ActivityLink tool="wind-down" state={{ fromTiredness: true }}><MoonStars size={18} aria-hidden="true" />Wind down</ActivityLink>
          <ActivityLink tool="focus" state={{ fromTiredness: true }}><Target size={18} aria-hidden="true" />Focus · 5 min</ActivityLink>
          <ActivityLink tool="move" state={{ fromTiredness: true }}><PersonSimple size={18} aria-hidden="true" />Move</ActivityLink>
        </>}
      </div>
      {panel === 'visual' && <VisualSheet topic={topic} bookmarks={bookmarks} onClose={close} />}
      {panel === 'note' && note && (
        <BottomSheet title="Show this note" eyebrow={note.title} onClose={close}>
          <p className="guide-note">{note.text}</p>
          <button className="btn btn--primary" type="button" onClick={close}>Hide note</button>
        </BottomSheet>
      )}
      {panel === 'care' && <VisualSheet topic="breakout-care" bookmarks={bookmarks} onClose={close} />}
    </>
  )
}

function GuideQuestion({ item, index, expanded, detailed, onToggle, onDetail }) {
  const card = useRef(null)
  const panel = `guide-answer-${index}`
  const ToggleIcon = expanded ? Minus : Plus
  useLayoutEffect(() => {
    if (expanded) card.current.scrollIntoView({ block: 'nearest' })
  }, [expanded, detailed])

  return (
    <div className="guide-question" data-open={expanded} ref={card}>
      <h2>
        <button type="button" aria-expanded={expanded} aria-controls={panel} onClick={onToggle}>
          <span className="guide-question__number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          {item.title}
          <ToggleIcon size={19} weight="bold" aria-hidden="true" />
        </button>
      </h2>
      <div id={panel} className="guide-answer" hidden={!expanded}>
        <p>{item.answer}</p>
        <button type="button" className="guide-answer__toggle" aria-expanded={detailed}
          aria-controls={`${panel}-more`} onClick={onDetail}>
          {detailed ? 'Show less' : 'Tell me more'}
          <CaretDown size={15} weight="bold" aria-hidden="true" />
        </button>
        <div id={`${panel}-more`} hidden={!detailed}>
          <p>{item.more}</p>
          <a href={item.source.url} target="_blank" rel="noopener noreferrer" className="guide-answer__source">
            Source · {item.source.label} <ArrowUpRight size={15} weight="bold" aria-hidden="true" />
          </a>
        </div>
      </div>
    </div>
  )
}

export function QuickGuide() {
  const { topic } = useParams()
  const guide = QUICK_GUIDES.find(item => item.id === topic)
  const navigate = useNavigate()
  const { state } = useLocation()
  if (!guide) return <Navigate to="/learn" replace />

  // Returning from a full article restores the question without adding a Back step per tap.
  function showQuestion(index, more = false) {
    navigate('.', { replace: true, state: { ...state, question: index, more } })
  }

  return (
    <div className="screen screen--pad-bottom screen--branded quick-guide" data-topic={topic}>
      <Masthead
        eyebrow="Quick answers"
        title={guide.title}
        onBack={() => state?.fromLesson || state?.fromTopic || state?.fromWellbeing ? navigate(-1) : navigate('/learn', { replace: true })}
        backLabel={state?.fromLesson ? 'Back to lesson' : state?.fromTopic ? 'Back to topic' : 'Back to Wellbeing'}
        right={<GuideIllustration topic={topic} />}
      />
      <TopicActions key={topic} topic={topic} />
      <div className="quick-guide__questions">
        {guide.questions.map((item, index) => {
          const expanded = state?.question === index
          return (
            <GuideQuestion key={item.title} item={item} index={index}
              expanded={expanded} detailed={expanded && state.more}
              onToggle={() => showQuestion(expanded ? null : index)}
              onDetail={() => showQuestion(index, !state.more)} />
          )
        })}
      </div>
      <RelatedGuide slug={guide.article} />
    </div>
  )
}
