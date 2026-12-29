import { Fragment, useState } from 'react'
import { ArrowRight, ArrowUpRight, BookmarkSimple } from '@phosphor-icons/react'
import BottomSheet from './BottomSheet.jsx'
import PoreDiagram from './PoreDiagram.jsx'
import PubertyDiagram from './PubertyDiagram.jsx'
import SleepPlanner from './SleepPlanner.jsx'
import { exampleStarts, GUIDE_SHEETS } from '../content/learn/visualGuides.js'
import '../styles/visual-guides.css'

function ExampleDates({ days }) {
  return (
    <div className="example-dates">
      {exampleStarts(days).map(({ month, day }, index) => (
        <Fragment key={index}>
          {index > 0 && <ArrowRight size={18} aria-hidden="true" />}
          <span><b>{month}</b> <strong>{day}</strong></span>
        </Fragment>
      ))}
    </div>
  )
}

function VisualSteps({ topic, guide }) {
  const [step, setStep] = useState(topic === 'skin' ? 1 : 0)
  const dates = topic === 'periods'
  const days = guide.options[step]
  return (
    <>
      <div className="visual-guide__scene">
        {topic === 'skin' && <PoreDiagram step={step} />}
        {topic === 'body' && <PubertyDiagram step={step} />}
        {dates && <ExampleDates days={days} />}
      </div>
      <div className="visual-steps" role="group" aria-label={dates ? 'Example cycle length' : guide.title}>
        {guide.options.map((option, index) => (
          <button key={option} type="button" aria-pressed={step === index} onClick={() => setStep(index)}>
            {dates ? option + ' days' : option}
          </button>
        ))}
      </div>
      <p className="visual-guide__caption" aria-live="polite" aria-atomic="true">
        {dates ? <>These example periods start {days} days apart. Months can have different lengths.
          <span className="sr-only"> {exampleStarts(days).map(d => d.month + ' ' + d.day).join(', ')}</span>
        </> : guide.captions[step]}
      </p>
    </>
  )
}

export function VisualSheet({ topic, bookmarks, onClose }) {
  const guide = GUIDE_SHEETS[topic]
  const saved = bookmarks.saved.includes(topic)
  return (
    <BottomSheet title={guide.title} onClose={onClose}>
      {guide.tips ? (
        <div className="info-copy">
          {guide.tips.map(tip => <p key={tip}>{tip}</p>)}
        </div>
      ) : (
        <div className="visual-guide" data-topic={topic}>
          <p className="visual-guide__hint">{guide.hint}</p>
          {topic === 'tiredness' ? <SleepPlanner /> : <VisualSteps topic={topic} guide={guide} />}
        </div>
      )}
      {bookmarks.error && <p role="alert">{bookmarks.error}</p>}
      <div className="visual-guide__footer">
        <a className="guide-answer__source" href={guide.source.url} target="_blank" rel="noopener noreferrer">
          {guide.source.label} <ArrowUpRight size={15} aria-hidden="true" />
        </a>
        <button className="visual-guide__save" type="button" aria-pressed={saved}
          aria-label={saved ? 'Remove from saved guides' : 'Save guide'}
          onClick={() => bookmarks.toggle(topic)}>
          <BookmarkSimple size={19} weight={saved ? 'fill' : 'regular'} aria-hidden="true" />
          {saved ? 'Saved' : 'Save'}
        </button>
      </div>
    </BottomSheet>
  )
}
