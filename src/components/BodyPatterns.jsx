import { useMemo, useState } from 'react'
import { ArrowRight, CaretLeft, CaretRight, Drop, Heartbeat, Lightning, MoonStars, Smiley, Sparkle } from '@phosphor-icons/react'
import { periodDate } from '../engine/cycleHistory.js'
import { bodyTopics } from '../lib/bodyPatterns.js'
import { useStore } from '../state/store.jsx'
import SignalDetailSheet from './SignalDetailSheet.jsx'

const icons = { energy: Lightning, sleep: MoonStars, mood: Smiley, skin: Sparkle, pain: Heartbeat, flow: Drop }
const modes = [['30', '30 days'], ['90', '90 days'], ['cycle', 'By cycle']]

function dateLabel(range, today) {
  if (!range) return ''
  const { from, to } = range
  const showYear = to.slice(0, 4) !== today.slice(0, 4)
  return from === to ? periodDate(from, showYear)
    : periodDate(from, from.slice(0, 4) !== to.slice(0, 4)) + ' – ' + periodDate(to, showYear)
}

export default function BodyPatterns({ mode, onMode, range, onCycle, today, records, onOpenCalendar, onCheckin, children }) {
  const { state: { dailyLogs, periodLogs, profile }, cycleHistory } = useStore()
  const [activeId, setActiveId] = useState(null)
  const topics = useMemo(() => bodyTopics({ dailyLogs, periodLogs, profile }, range),
    [dailyLogs, periodLogs, profile, range])
  const active = topics.find(topic => topic.id === activeId)
  const starts = cycleHistory.intervals.map(row => row.from).concat(cycleHistory.current?.start || [])
  const index = starts.indexOf(range?.from)
  const dates = dateLabel(range, today)
  const byCycle = mode === 'cycle'
  return (
    <section className="body-patterns" aria-labelledby="body-patterns-title">
      <div className="body-patterns__heading">
        <h2 id="body-patterns-title">Your body</h2>
        {!byCycle && <span>{dates}</span>}
      </div>
      <div className="pattern-ranges" role="group" aria-label="Time range">
        {modes.map(([key, label]) => (
          <button type="button" key={key} aria-pressed={key === mode} onClick={() => onMode(key)}>{label}</button>
        ))}
      </div>
      {byCycle && range && (
        <div className="pattern-cycle">
          <button type="button" disabled={index <= 0} aria-label="Previous cycle" onClick={() => onCycle(starts[index - 1])}>
            <CaretLeft size={18} weight="bold" aria-hidden="true" />
          </button>
          <span aria-live="polite">{range.from === cycleHistory.current.start && 'This cycle · '}{dates}</span>
          <button type="button" disabled={index >= starts.length - 1} aria-label="Next cycle" onClick={() => onCycle(starts[index + 1])}>
            <CaretRight size={18} weight="bold" aria-hidden="true" />
          </button>
        </div>
      )}
      {!range ? (
        <button className="cycle-list-row" type="button" onClick={() => onOpenCalendar(today, true)}>
          Add a period start <ArrowRight size={17} aria-hidden="true" />
        </button>
      ) : records.status === 'loading' ? <p role="status">Loading saved days…</p>
        : records.status === 'error' ? (
          <button type="button" className="cycle-list-row" onClick={records.retry}>Couldn’t load these dates. Try again</button>
        ) : (
          <>
            {topics.some(topic => topic.entries.length) ? (
              <div className="body-grid">
                {topics.map(topic => {
                  const Icon = icons[topic.id]
                  return (
                    <button type="button" className="body-topic" data-topic={topic.id} aria-haspopup="dialog"
                      key={topic.id} id={`body-signal-${topic.id}`} onClick={() => setActiveId(topic.id)}>
                      <span><Icon size={22} weight="duotone" aria-hidden="true" />{topic.title}
                        <CaretRight size={14} weight="bold" aria-hidden="true" /></span>
                      {topic.entries.length > 0 && <small>{topic.summary}</small>}
                    </button>
                  )
                })}
              </div>
            ) : (
              <button type="button" className="cycle-list-row" onClick={() => onCheckin(range.to)}>
                <span>No entries in this range<small>Add a check-in</small></span><ArrowRight size={17} aria-hidden="true" />
              </button>
            )}
            {children}
            {active && <SignalDetailSheet topic={active} dates={dates} today={today} end={range.to}
              onClose={() => setActiveId(null)} onOpenCalendar={onOpenCalendar} onCheckin={onCheckin} />}
          </>
        )}
    </section>
  )
}
