import { Link, Navigate, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { ArrowLeft, ArrowRight, BookmarkSimple } from '@phosphor-icons/react'
import LessonArt from '../components/LessonArt.jsx'
import LessonSources from '../components/LessonSources.jsx'
import Masthead from '../components/Masthead.jsx'
import { LESSONS, lessonExample } from '../content/learn/lessons.js'
import useSavedVisuals from '../lib/useSavedVisuals.js'

function ExampleControl({ settings, example, value, onChange }) {
  const { label, options, min, max, step, anchor } = settings
  if (options) {
    return (
      <div className="visual-steps lesson-options" role="group" aria-label={label}>
        {options.map((option, i) => (
          <button type="button" key={option} aria-pressed={i === value} onClick={() => onChange(i)}>
            {option}
          </button>
        ))}
      </div>
    )
  }
  return (
    <label className="lesson-slider">
      <span>
        <span>{settings.hideLabel ? '' : label + ' '}<strong>{example.label}</strong></span>
        <span>{anchor}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value}
        style={{ '--fill': (value - min) / (max - min) * 100 + '%' }}
        aria-label={label} aria-valuetext={example.spoken} onChange={e => onChange(e.target.valueAsNumber)} />
    </label>
  )
}

export default function BodyLesson() {
  const { topic } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const bookmarks = useSavedVisuals()
  const { lessons: [progress, setProgress] } = useOutletContext()
  if (!Object.hasOwn(LESSONS, topic)) return <Navigate to="/learn" replace />

  const lesson = LESSONS[topic]
  const saved = bookmarks.savedLessons.includes(topic)
  const { step = 0, value = lesson.example.initial } = progress[topic] ?? {}
  const last = step === lesson.steps.length - 1
  const sceneValue = last ? value : lesson.example.initial
  const example = lessonExample(topic, sceneValue)
  const [heading, caption] = lesson.steps[step]

  function update(nextStep, nextValue = value) {
    setProgress(prev => ({ ...prev, [topic]: { step: nextStep, value: nextValue } }))
  }

  function leave() {
    if (state?.fromTopic || state?.fromSaved) navigate(-1)
    else navigate(`/learn/lesson/${topic}`, { replace: true })
  }

  function advance() {
    if (last) {
      update(0, lesson.example.initial)
      leave()
    } else {
      update(step + 1)
    }
  }

  return (
    <div className="screen screen--pad-bottom screen--branded quick-guide body-lesson">
      <Masthead
        title={lesson.name}
        onBack={leave}
        backLabel={state?.fromSaved ? 'Back to Saved' : 'Back to library'}
        right={
          <button type="button" className="info-button lesson-bookmark" aria-label={saved ? 'Remove from saved lessons' : 'Save lesson'}
            aria-pressed={saved} onClick={() => bookmarks.toggleLesson(topic)}>
            <BookmarkSimple size={21} weight={saved ? 'fill' : 'regular'} aria-hidden="true" />
          </button>
        }
      />
      <main>
        {bookmarks.error && <p role="alert">{bookmarks.error}</p>}
        <div className="card lesson-body" data-interactive={last}>
          <LessonArt topic={topic} step={step} value={sceneValue} example={example} />
          <div aria-live="polite" aria-atomic="true" className="lesson-text">
            <h2>{heading}</h2>
            <p>{last && example.caption && example.caption + ' '}{caption}</p>
          </div>
          {last && <ExampleControl settings={lesson.example} value={value} example={example} onChange={v => update(step, v)} />}
          <div className="lesson-steps">
            {step > 0 && <button className="btn btn--ghost" type="button" onClick={() => update(step - 1)}>
              <ArrowLeft size={17} aria-hidden="true" /> Back
            </button>}
            <span>{step + 1} of {lesson.steps.length}
              <span className="lesson-dots" aria-hidden="true">
                {lesson.steps.map(([title], i) => <i key={title} data-current={i === step} />)}
              </span>
            </span>
            <button className="btn btn--primary lesson-next" type="button" onClick={advance}>
              {last ? 'Done' : step === 0 ? 'Next' : 'Try it'}
              {!last && <ArrowRight size={17} weight="bold" aria-hidden="true" />}
            </button>
          </div>
        </div>
        <footer className="learning-footer">
          <LessonSources lesson={lesson} />
          <Link to={`/learn/answers/${topic}`} state={{ fromLesson: true }}>
            More on {lesson.name.toLowerCase()} <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </footer>
      </main>
    </div>
  )
}
