import { useState } from 'react'
import { Link, Navigate, useOutletContext, useParams } from 'react-router-dom'
import { ArrowRight, BookmarkSimple, BookOpenText, ChatCircleText } from '@phosphor-icons/react'
import LessonSources from '../components/LessonSources.jsx'
import Masthead from '../components/Masthead.jsx'
import { VisualSheet } from '../components/VisualGuide.jsx'
import { LESSONS, topicReads } from '../content/learn/lessons.js'
import { GUIDE_SHEETS } from '../content/learn/visualGuides.js'
import { BookmarkButton, useLearnLibrary } from './Learn.jsx'
import { WellbeingTools } from './Wellbeing.jsx'
import skin from '../assets/soft-focus/skin.webp'
import periods from '../assets/soft-focus/periods.webp'
import tiredness from '../assets/soft-focus/tiredness.webp'
import body from '../assets/soft-focus/body.webp'
import '../styles/learning.css'

const covers = { skin, periods, tiredness, body }

function FeaturedLesson({ topic }) {
  const { lessons: [progress] } = useOutletContext()
  const lesson = LESSONS[topic]
  const step = progress[topic]?.step ?? 0
  return (
    <Link to={`/learn/lesson/${topic}/read`} state={{ fromTopic: true }} className="topic-feature">
      <img key={topic} src={covers[topic]} alt="" width="840" height="516" />
      <span className="topic-feature__label">
        <BookOpenText size={16} aria-hidden="true" />
        Visual lesson{step > 0 && ` · ${step + 1}/${lesson.steps.length}`}
      </span>
      {/* Keep the last two words of longer titles together on the cover. */}
      <strong>{lesson.title.replace(/ (\S+) (\S+)$/, ' $1\u00a0$2')}</strong>
      <span className="topic-feature__action">
        {step > 0 ? 'Continue' : 'Start lesson'} <ArrowRight size={17} aria-hidden="true" />
      </span>
    </Link>
  )
}

function PracticeRow({ id, bookmarks }) {
  const [open, setOpen] = useState(false)
  const guide = GUIDE_SHEETS[id]
  return (
    <li className="topic-read">
      <button type="button" className="topic-read__open" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <strong>{guide.shortcut}</strong>
        <small>{guide.tips ? 'Quick tips' : 'Activity'}</small>
      </button>
      <BookmarkButton kind="guide" slug={id} title={guide.shortcut} saved={bookmarks.saved} onToggle={bookmarks.toggle} />
      {open && <VisualSheet topic={id} bookmarks={bookmarks} onClose={() => setOpen(false)} />}
    </li>
  )
}

export default function TopicLibrary() {
  const { topic = 'skin' } = useParams()
  const { saved, toggle, visuals, articles, savedCount } = useLearnLibrary()
  if (!Object.hasOwn(covers, topic)) return <Navigate to="/learn" replace />

  const lesson = LESSONS[topic]
  const reads = topicReads(topic, articles)
  const practice = topic === 'skin' ? 'breakout-care' : topic

  return (
    <div className="screen screen--pad-bottom screen--branded topic-library">
      <Masthead
        title="Learn"
        right={
          <Link className="masthead__action" to="/learn/library?filter=saved" state={{ fromTopic: true }}>
            <BookmarkSimple size={18} weight={savedCount ? 'fill' : 'regular'} aria-hidden="true" />
            Saved
          </Link>
        }
      />
      <div className="topic-library__page">
        <nav className="topic-tabs" aria-label="Topics">
          {Object.keys(covers).map(id => (
            <Link key={id} to={`/learn/lesson/${id}`} replace aria-current={topic === id ? 'page' : undefined}>
              {LESSONS[id].name}
            </Link>
          ))}
        </nav>
        <main aria-label={lesson.name}>
          <FeaturedLesson topic={topic} />
          <div className="topic-reading__heading">
            <h2>{topic === 'body' ? 'More to explore' : `More on ${lesson.name.toLowerCase()}`}</h2>
            <Link to="/learn/library" state={{ fromTopic: true }}>
              All guides <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
          {visuals.error && <p role="alert">{visuals.error}</p>}
          <ul className="topic-reads">
            <PracticeRow key={practice} id={practice} bookmarks={visuals} />
            {reads.map(article => (
              <li className="topic-read" key={article.slug}>
                <Link className="topic-read__open" to={`/learn/${article.slug}`}>
                  <strong>{article.title}</strong>
                  <small>{article.readMinutes} min read</small>
                </Link>
                <BookmarkButton slug={article.slug} title={article.title} saved={saved} onToggle={toggle} />
              </li>
            ))}
          </ul>
        </main>
        <footer className="learning-footer">
          <Link to={`/learn/answers/${topic}`} state={{ fromTopic: true }}>
            <ChatCircleText size={18} aria-hidden="true" /> Quick answers
          </Link>
          <LessonSources lesson={lesson} />
          <WellbeingTools />
        </footer>
      </div>
    </div>
  )
}
