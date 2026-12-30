import { useState } from 'react'
import { periodDate } from '../engine/cycleHistory.js'
import { cycleRingLayout } from '../lib/cycleRing.js'
import CycleOverlayChart from './CycleOverlayChart.jsx'
import BottomSheet from './BottomSheet.jsx'
import Masthead from './Masthead.jsx'

const PHASES = {
  menstrual: { name: 'Period', onPlum: '#fcacc8', color: '#ad587e', detail: 'Your uterus sheds its lining.' },
  follicular: { name: 'Follicular', onPlum: '#c4a3e2', color: '#9470af', detail: 'An egg starts to mature during your period.' },
  ovulation: { name: 'Ovulation', onPlum: '#ecc17f', color: '#b48b45', detail: 'An ovary releases an egg.' },
  luteal: { name: 'Luteal', onPlum: '#9fcbb7', color: '#648e72', detail: 'The time between ovulation and your next period.' },
}
const ringRadius = 48

function markerHelp(marker, { length, reason, historical, possible }, date) {
  if (possible) return 'This may be part of the period you logged. Only days you confirm count as period days.'
  if (reason === 'possible-start') return 'Your period may start around this date. Your count resets when you log a new start.'
  if (reason === 'no-estimate') return 'There’s no cycle day estimate for this date. The four sections are a guide.'
  if (!marker) return 'No period start is recorded on or before this date.'
  if (marker.kind === 'logged') return `The dot marks a period you logged ${date === 'today' ? date : 'on ' + date}.`
  if (historical) return `The open dot shows this day in the ${length} days between recorded starts. The sections are a guide.`
  if (marker.kind === 'estimate') return `The dot marks ${date} on an estimated ${length}-day cycle. Dates alone can’t confirm ovulation.`
  if (marker.pastScale) return 'The open dot stays at the end of the scale. Your day count continues until you record a new start.'
  const context = reason === 'schedule' ? 'Phase estimates are off while birth control tracking is on.'
    : reason === 'variable' ? 'Your recent cycles vary too much to estimate your phase.'
      : 'The four sections are a guide.'
  return `The open dot shows elapsed days on a ${marker.scale}-day scale. ${context}`
}

function PhaseArcs({ sections, highlight, miniature = false }) {
  return (
    <g fill="none" strokeLinecap="round" transform="rotate(-90)">
      {sections.map(({ phase, offset, size }) => {
        const active = highlight === phase
        // Leave room for the round caps, including on a one-day section.
        const gap = Math.min(miniature ? 6.5 : 4.6, size - 0.2)
        return (
          <circle key={phase} r={ringRadius} pathLength="100"
            stroke={miniature ? (active ? PHASES[phase].color : '#d9cdd7') : PHASES[phase].onPlum}
            strokeWidth={miniature ? (active ? 16 : 7) : (active ? 9 : 7)}
            strokeDasharray={`${size - gap} ${100 - size + gap}`} strokeDashoffset={-offset - gap / 2} />
        )
      })}
    </g>
  )
}

function CycleRing({ day, layout, onOpen, label }) {
  const { sections, current, marker } = layout
  const countOnly = marker?.kind === 'count'
  return (
    <button type="button" className="cycle-ring" onClick={onOpen} aria-haspopup="dialog"
      aria-label={`${day ? `Cycle day ${day}` : 'Cycle day unavailable'}. ${label}`}>
      {/* Center both arcs and marker at SVG (0, 0), independent of the viewBox padding. */}
      <svg viewBox="-57 -57 114 114" aria-hidden="true">
        <PhaseArcs sections={sections} highlight={current} />
        {marker && <circle className="cycle-ring__marker" cy={-ringRadius} r="5.7"
          fill={countOnly ? '#472941' : '#fffaf7'} stroke={countOnly ? '#fffaf7' : '#472941'}
          strokeWidth="2.5" style={{ transform: `rotate(${marker.angle}deg)` }} />}
      </svg>
      <strong>{day ?? '—'}</strong>
      <span>Cycle day</span>
    </button>
  )
}

function PhaseKey({ layout, date }) {
  const { sections, current, marker } = layout
  return (
    <ul className="phase-key">
      {sections.map(({ phase }) => (
        <li key={phase} aria-current={phase === current ? 'step' : undefined}>
          <svg viewBox="-60 -60 120 120" aria-hidden="true">
            <PhaseArcs sections={sections} highlight={phase} miniature />
          </svg>
          <div>
            <strong>{PHASES[phase].name}</strong>
            {phase === current && <small>{marker.kind === 'logged' ? 'Logged' : 'Estimated'} {date}</small>}
            <span>{PHASES[phase].detail}</span>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function CycleMasthead({ position, today, selectedDate = today }) {
  const [showGuide, setShowGuide] = useState(false)
  const openGuide = () => setShowGuide(true)
  const { start, recordedToday, length, phase } = position
  const layout = cycleRingLayout(position)
  const isToday = selectedDate === today
  const future = selectedDate > today
  const date = isToday ? 'today' : periodDate(selectedDate, selectedDate.slice(0, 4) !== today.slice(0, 4))
  const startDate = start && periodDate(start, start.slice(0, 4) !== today.slice(0, 4))
  const status = !isToday ? `${date} · ${future ? 'Upcoming' : recordedToday ? 'Period logged' : 'Selected'}`
    : !start ? 'No period dates yet'
    : recordedToday ? 'Period recorded today' : `Last period started ${startDate}`
  const caption = position.possible ? 'Possible period day'
    : position.reason === 'possible-start' ? 'Possible period start'
    : position.reason === 'no-estimate' ? 'No estimate for this date'
    : !isToday && !start ? 'Cycle day unknown'
    : !isToday && !future ? `Started ${startDate}`
    : future && !phase ? 'Estimated day count'
    : !length ? (recordedToday ? `Started ${startDate}` : start ? 'Day count only' : 'Log a start to see your day')
    : phase && !recordedToday
      ? phase === 'menstrual' ? 'Estimated period days' : `Estimated ${phase === 'ovulation' ? 'ovulatory' : phase} phase`
      : `Estimated cycle · ${length} days`

  return (
    <>
      <Masthead>
        <div className="cycle-overview">
          <div>
            <p className="masthead__eyebrow">My Body</p>
            <h1>My cycle</h1>
            <p className="cycle-overview__status" aria-live="polite">{status}</p>
            <button type="button" className="cycle-overview__link" aria-haspopup="dialog" onClick={openGuide}>
              About the phases
            </button>
            <p className="cycle-overview__caption">{caption}</p>
          </div>
          <CycleRing day={position.day} layout={layout} onOpen={openGuide}
            label={`${future ? date + ' · ' + caption : !isToday || recordedToday ? status : caption}. About the phases`} />
        </div>
      </Masthead>
      {showGuide && (
        <BottomSheet title="Cycle phases" eyebrow={start && `${isToday ? 'Today' : date} · ${future ? 'Estimated day' : 'Day'} ${position.day}`} onClose={() => setShowGuide(false)}>
          <div className="info-copy">
            <PhaseKey layout={layout} date={date} />
            <p>{markerHelp(layout.marker, position, date)}</p>
          </div>
          <details className="phase-example">
            <summary>See an example cycle</summary>
            <p className="cycle-note">This example uses made-up data for 28 days. Your cycle may look different.</p>
            <CycleOverlayChart cycleDay={null} />
          </details>
          <div className="bottom-sheet__actions">
            <button className="btn btn--primary" type="button" onClick={() => setShowGuide(false)}>Done</button>
          </div>
        </BottomSheet>
      )}
    </>
  )
}
