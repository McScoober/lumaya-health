import { useId, useLayoutEffect, useRef } from 'react'
import {
  BatteryLow, Brain, CalendarDots, CaretDown, Drop, DropHalf, HeartStraight, Lightning,
  MoonStars, PersonArmsSpread, SmileyMeh, Sparkle, Spiral, WaveSine, Waves, Wind,
} from '@phosphor-icons/react'
import InlineDropdown from './InlineDropdown.jsx'
import { observationRanges } from '../lib/symptomObservations.js'
import '../styles/symptom-overview.css'

const symbols = {
  'Heavy flow': [Drop, 'rose'],
  Spotting: [DropHalf, 'rose'],
  'Discharge changes': [Drop, 'sage'],
  Cramps: [WaveSine, 'peach'],
  Pain: [Lightning, 'peach'],
  'Back pain': [PersonArmsSpread, 'peach'],
  'Mood changes': [SmileyMeh, 'sage'],
  'Low energy or fatigue': [BatteryLow, 'sage'],
  'Sleep trouble': [MoonStars, 'lilac'],
  'Skin breakout': [Sparkle, 'rose'],
  'Breast tenderness': [HeartStraight, 'rose'],
  Headache: [Brain, 'lilac'],
  Dizziness: [Spiral, 'lilac'],
  Bloating: [Wind, 'sage'],
  Nausea: [Waves, 'sage'],
}

function ObservationRow({ card, open, onToggle, children }) {
  const id = useId()
  const row = useRef(null)
  const [Icon, tone] = symbols[card.name] || [CalendarDots, 'sage']
  const count = card.dates.length

  // Allow a row low in the list to open above the tab bar. Leave the scroll
  // position alone when the expanded row already fits on screen.
  useLayoutEffect(() => {
    if (!open) return
    const el = row.current
    const screen = el.closest('.screen')
    if (!screen) return
    const bounds = screen.getBoundingClientRect()
    const box = el.getBoundingClientRect()
    const below = box.bottom - bounds.bottom + 16
    const above = box.top - bounds.top - 12
    if (above < 0 || below > 0) screen.scrollTop += Math.min(above, Math.max(0, below))
  }, [open])

  return (
    <div ref={row} className="observation-row" data-tone={tone}>
      <h3>
        <button type="button" className="observation-toggle" aria-expanded={open}
          aria-controls={id} onClick={onToggle}>
          <span className="observation-icon"><Icon size={23} weight="duotone" aria-hidden="true" /></span>
          <span className="observation-name">{card.name}</span>
          <span className="observation-count">{count} {count === 1 ? 'day' : 'days'}</span>
          <CaretDown className="observation-caret" weight="bold" size={17} aria-hidden="true" />
        </button>
      </h3>
      <div id={id} className="observation-detail" hidden={!open}>{open && children}</div>
    </div>
  )
}

export default function ObservationPicker({ cards, range, ranges = observationRanges, onRangeChange, openIndex, onToggle, children }) {
  const hasSymptoms = cards.length && cards[0].name !== 'Check-ins'
  return (
    <section className="observation-picker" aria-label="From my check-ins">
      <div className="symptom-controls">
        <h2>{hasSymptoms ? 'Symptoms logged' : 'My check-ins'}</h2>
        {ranges.length > 1 ? (
          <InlineDropdown value={range} options={ranges} onChange={onRangeChange} />
        ) : <span>{ranges[0].label}</span>}
      </div>
      {cards.length ? (
        <div className="observation-list">
          {cards.map((card, i) => (
            <ObservationRow key={card.name} card={card} open={i === openIndex}
              onToggle={() => onToggle(i === openIndex ? -1 : i)}>
              {i === openIndex && children(card)}
            </ObservationRow>
          ))}
        </div>
      ) : <p className="observation-empty">No check-ins for these dates yet.</p>}
    </section>
  )
}
