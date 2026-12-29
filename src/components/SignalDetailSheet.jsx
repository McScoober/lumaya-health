import { useState } from 'react'
import { ArrowRight, CaretRight } from '@phosphor-icons/react'
import { periodDate } from '../engine/cycleHistory.js'
import BottomSheet from './BottomSheet.jsx'

export default function SignalDetailSheet({ topic, dates, today, end, onClose, onOpenCalendar, onCheckin }) {
  const [filter, setFilter] = useState(null)
  const { entries, groups, title } = topic
  const matches = filter ? entries.filter(entry => entry.label === filter) : entries
  return (
    <BottomSheet title={title} eyebrow={dates} onClose={onClose}>
      {entries.length ? (
        <div className="topic-detail" data-topic={topic.id}>
          <p>{entries.length} {entries.length === 1 ? 'day' : 'days'} logged{groups.length > 1 && ' · Tap a bar to filter'}</p>
          <div className="topic-chart" role="group" aria-label="Filter dates by answer">
            {groups.map(({ label, count }) => (
              <button type="button" key={label} aria-pressed={label === filter}
                aria-label={`${label}, ${count} ${count === 1 ? 'day' : 'days'}`}
                onClick={() => setFilter(filter === label ? null : label)}>
                <span>{label}</span>
                <span className="topic-chart__track" aria-hidden="true">
                  <span style={{ width: `${100 * count / entries.length}%` }} />
                </span>
                <strong>{count}</strong>
              </button>
            ))}
          </div>
          <div className="topic-dates">
            <h3 aria-live="polite">{filter || 'All dates'} · {matches.length}</h3>
            {filter && <button type="button" onClick={() => setFilter(null)}>Show all</button>}
          </div>
          <div className="topic-matches" style={{ '--rows': Math.min(entries.length, 6) }}>
            {matches.map(entry => (
              <button type="button" className="cycle-list-row" key={entry.key} onClick={() => onOpenCalendar(entry.key)}>
                <span>{periodDate(entry.key, entry.key.slice(0, 4) !== today.slice(0, 4))}</span>
                <span>{entry.detail || entry.label}</span>
                <CaretRight size={15} weight="bold" aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      ) : (
        <button type="button" className="cycle-list-row" onClick={() => topic.id === 'flow' ? onOpenCalendar(end) : onCheckin(end)}>
          <span>No {title.toLowerCase()} entries in this range<small>{topic.id === 'flow' ? 'Choose a period day' : 'Add an entry'}</small></span>
          <ArrowRight size={17} weight="bold" aria-hidden="true" />
        </button>
      )}
    </BottomSheet>
  )
}
