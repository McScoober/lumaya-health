import { useState } from 'react'
import { periodDate } from '../engine/cycleHistory.js'
import { periodLinkForDate, suggestedPeriodLink } from '../engine/periodLinks.js'

// Both logging surfaces show the same editable choice before joining dates.
export default function usePeriodLinkChoice(logs, dateKey, period) {
  const [edit, setEdit] = useState(null)
  if (period !== true) return {}
  const suggestion = suggestedPeriodLink(logs, dateKey)
  const link = suggestion || periodLinkForDate(logs, dateKey)
  if (!link) return {}

  const changed = edit?.dateKey === dateKey && edit.previous === link.previous
  const linked = changed ? edit.linked : link.linked
  const periodChoices = suggestion || linked !== link.linked
    ? { [dateKey]: linked ? 'same' : 'new' } : undefined
  const label = `Same period as ${periodDate(link.previous)}`
  return {
    periodChoices,
    linkControl: (
      <label className="profile-toggle-row period-link">
        <strong>{label}</strong>
        <button type="button" className="profile-switch" role="switch" aria-label={label} aria-checked={linked}
          onClick={() => setEdit({ dateKey, previous: link.previous, linked: !linked })}><span /></button>
      </label>
    ),
  }
}
