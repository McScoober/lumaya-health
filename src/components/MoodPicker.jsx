import { DAILY_MOODS, MIXED_MOOD } from '../lib/dailyMood.js'

const MOUTHS = {
  low: 'M13 27q7-8 14 0',
  meh: 'M14 25q6-3 12-1',
  okay: 'M14 24h12',
  good: 'M13 23q7 8 14 0',
  great: 'M12 22h16q-1 9-8 9t-8-9Z',
}

export default function MoodPicker({ labelledBy, mood, onChange, compact = false }) {
  function choose(option) {
    onChange(mood?.key === option.key ? null : option)
  }

  return (
    <div role="group" aria-labelledby={labelledBy} className={compact ? 'mood-picker--compact' : undefined}>
      <div className="feeling-grid">
        {DAILY_MOODS.map((option) => (
          <button
            key={option.key}
            type="button"
            id={`vibe-${option.key}`}
            className="feeling-choice"
            aria-pressed={mood?.key === option.key}
            onClick={() => choose(option)}
          >
            <svg viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.7"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="20" cy="20" r="16" />
              <path d="M14 16h.01M26 16h.01" strokeWidth="3.5" />
              <path d={MOUTHS[option.key]} />
            </svg>
            <span>{option.label}</span>
          </button>
        ))}
      </div>
      <button type="button" className="feeling-mixed" aria-pressed={mood?.key === MIXED_MOOD.key}
        onClick={() => choose(MIXED_MOOD)}>
        {MIXED_MOOD.label}
      </button>
    </div>
  )
}
