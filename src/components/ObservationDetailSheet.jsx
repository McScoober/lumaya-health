import { ArrowRight, ChatCircleText, Check, ClipboardText, Plus } from '@phosphor-icons/react'
import { periodDate } from '../engine/cycleHistory.js'
import BottomSheet from './BottomSheet.jsx'

export default function ObservationDetailSheet({
  observation,
  selected,
  onToggleSelected,
  summaryDays,
  onReviewSummary,
  onPrepare,
  onOpenCalendar,
  onClose,
}) {
  const dates = [...observation.dates].sort().reverse()
  const year = String(new Date().getFullYear())
  return (
    <BottomSheet title={observation.title} eyebrow="Repeated patterns" onClose={onClose}>
      <div className="observation-content">
        <p>{observation.body}</p>
        {observation.id !== 'impact' && observation.impactDays > 0 && (
          <p>You logged an impact on daily life on {observation.impactDays} of those days.</p>
        )}
        {dates.length > 0 && (
          <details>
            <summary>Matching dates · {dates.length}</summary>
            <div className="cycle-recorded-days">
              {dates.map(key => (
                <button key={key} type="button" onClick={() => onOpenCalendar(key)}>
                  {periodDate(key, key.slice(0, 4) !== year)}
                </button>
              ))}
            </div>
          </details>
        )}
        <details>
          <summary>What else can I track?</summary>
          <p>{observation.missing}</p>
          <p>{observation.next}</p>
        </details>
        <div className="observation-sheet__actions">
          <button type="button" className="observation-sheet__select" aria-pressed={selected} onClick={onToggleSelected}>
            {selected ? <Check size={18} weight="bold" /> : <Plus size={18} weight="bold" />}
            <span>{selected ? 'Added to visit' : 'Add to visit'}</span>
          </button>
          <button type="button" onClick={onReviewSummary}>
            <ClipboardText size={18} weight="duotone" />
            <span>Review {summaryDays}-day summary</span>
            <ArrowRight size={16} weight="bold" />
          </button>
          <button type="button" onClick={onPrepare}>
            <ChatCircleText size={18} weight="duotone" />
            <span>Prepare what to say</span>
            <ArrowRight size={16} weight="bold" />
          </button>
        </div>

        <p className="cycle-note">Based on your entries. This isn’t a diagnosis.</p>
      </div>
    </BottomSheet>
  )
}
