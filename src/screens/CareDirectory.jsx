import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  ArrowUpRight, BookOpenText, CaretDown, ChatCircleText, FirstAid, Heartbeat,
  Hospital, MagnifyingGlass, NotePencil, Phone, ShieldCheck, Stethoscope,
} from '@phosphor-icons/react'
import BottomSheet from '../components/BottomSheet.jsx'
import Masthead from '../components/Masthead.jsx'
import { HEALTH_811, OHIP_NOTE, ONTARIO_CARE_OPTIONS } from '../content/route/care.js'

const icons = {
  'walk-in': Hospital,
  'primary-care': Stethoscope,
  'health-care-connect': MagnifyingGlass,
  'sexual-health': Heartbeat,
  'youth-mental-health': ChatCircleText,
}

function SourceLink({ guide, className }) {
  return (
    <a href={guide.sourceUrl} target="_blank" rel="noreferrer" className={className}>
      {guide.sourceLabel} <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
    </a>
  )
}

function RelatedAction({ related, onOpen }) {
  if (related === 'services') return (
    <a href={HEALTH_811.sourceUrl} target="_blank" rel="noreferrer" aria-label="Find services on Health811">
      Find services <ArrowUpRight size={16} weight="bold" aria-hidden="true" />
    </a>
  )
  const guide = ONTARIO_CARE_OPTIONS.find(item => item.id === related)
  return (
    <button type="button" aria-haspopup="dialog" onClick={() => onOpen(guide)}>
      <BookOpenText size={17} aria-hidden="true" /> {guide.guideLabel}
    </button>
  )
}

function CareOption({ item, expanded, onToggle, onOpen }) {
  const Icon = icons[item.id]
  const row = useRef(null)
  const wasExpanded = useRef(expanded)
  useLayoutEffect(() => {
    // Keep the links in view when switching rows, without moving the page on entry.
    if (expanded && !wasExpanded.current) row.current.scrollIntoView({ block: 'nearest' })
    wasExpanded.current = expanded
  }, [expanded])

  return (
    <div className="care-option" ref={row}>
      <button type="button" className="care-option__trigger" onClick={onToggle}
        aria-expanded={expanded} aria-controls={`care-option-${item.id}`}>
        <span className="care-option__icon" data-care={item.id}>
          <Icon size={21} weight="duotone" aria-hidden="true" />
        </span>
        <span>{item.title}</span>
        <CaretDown className="care-option__caret" size={17} weight="bold" aria-hidden="true" />
      </button>
      <div className="care-option__detail" id={`care-option-${item.id}`} hidden={!expanded}>
        <p>{item.text}</p>
        <div className="care-option__actions" data-related={item.related}>
          <SourceLink guide={item} />
          <RelatedAction related={item.related} onOpen={onOpen} />
        </div>
      </div>
    </div>
  )
}

function CareSheet({ guide, onClose }) {
  return (
    <BottomSheet title={guide.title} onClose={onClose}>
      <div className="info-copy">
        {guide.facts.map(([heading, text]) => (
          <div key={heading}><h3>{heading}</h3><p>{text}</p></div>
        ))}
        <div className="care-question">
          <h3>What you could ask</h3>
          <blockquote>“{guide.question}”</blockquote>
        </div>
      </div>
      <div className="bottom-sheet__actions">
        <SourceLink guide={guide} className="btn btn--primary care-sheet-link" />
      </div>
    </BottomSheet>
  )
}

export default function CareDirectory({ urgentReady }) {
  const navigate = useNavigate()
  const [expandedId, setExpandedId] = useState('walk-in')
  const [sheet, setSheet] = useState(null)
  function back() {
    if (window.history.state?.idx > 0) navigate(-1)
    else navigate('/route', { replace: true })
  }

  return (
    <div className="screen screen--pad-bottom screen--branded route-screen care-directory">
      <Masthead eyebrow="Ontario" title="Find care" onBack={back} />
      <section className="care-811">
        <a className="care-811__web" href={HEALTH_811.sourceUrl} target="_blank" rel="noreferrer">
          <span className="care-811__icon"><Phone size={21} aria-hidden="true" /></span>
          <span>
            <strong>{HEALTH_811.title} <ArrowUpRight size={15} weight="bold" aria-hidden="true" /></strong>
            <small>{HEALTH_811.summary}</small>
          </span>
        </a>
        <a className="btn btn--primary care-811__call" href="tel:811">Call 811</a>
      </section>
      <h2>Care guides</h2>
      <div className="care-option-list">
        {ONTARIO_CARE_OPTIONS.map(item => (
          <CareOption key={item.id} item={item} expanded={expandedId === item.id}
            onToggle={() => setExpandedId(current => current === item.id ? null : item.id)}
            onOpen={setSheet} />
        ))}
      </div>
      <div className="care-shortcuts">
        <Link to="/route/talk"><NotePencil size={20} aria-hidden="true" /> Visit prep</Link>
        <button type="button" aria-haspopup="dialog" onClick={() => setSheet(OHIP_NOTE)}>
          <ShieldCheck size={20} aria-hidden="true" /> {OHIP_NOTE.title}
        </button>
      </div>
      {urgentReady && <Link className="route-urgent-link" to="/route/care/urgent"><FirstAid size={18} /> Need care now?</Link>}
      {sheet && <CareSheet guide={sheet} onClose={() => setSheet(null)} />}
    </div>
  )
}
