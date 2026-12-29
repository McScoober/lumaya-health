import { useState } from 'react'
import { MAX_CYCLE_DAYS, MIN_CYCLE_DAYS, validCycleLength } from '../engine/periodForecast.js'
import { useStore } from '../state/store.jsx'
import BottomSheet from './BottomSheet.jsx'

export default function UsualCycleLength({ onClose }) {
  const { state, dispatch } = useStore()
  const saved = state.profile.usualCycleLength
  const [input, setInput] = useState(String(saved ?? ''))
  const days = Number(input)
  const valid = validCycleLength(days)
  const invalid = input.length >= 2 && !valid
  function save(value) {
    dispatch({ type: 'SET_PROFILE', payload: { usualCycleLength: value } })
    onClose()
  }
  return (
    <BottomSheet title="Usual cycle length" eyebrow="Optional" onClose={onClose}>
      <form className="cycle-length" onSubmit={event => {
        event.preventDefault()
        if (valid) save(days)
      }}>
        <p>Count from the first day of one period to the first day of the next.</p>
        <label>
          <span>Days between starts</span>
          <input type="text" inputMode="numeric" maxLength={2} value={input} autoComplete="off"
            onChange={event => setInput(event.target.value.replace(/\D/g, ''))}
            aria-invalid={invalid} aria-describedby="cycle-length-hint" />
        </label>
        <p id="cycle-length-hint" aria-live="polite">{invalid
          ? `Maisie can only estimate from ${MIN_CYCLE_DAYS}–${MAX_CYCLE_DAYS} days. You can leave this blank.`
          : 'Maisie uses this until it has enough recorded dates. If you’re unsure, you can skip it.'}</p>
        <div className="bottom-sheet__actions">
          {saved ? <button type="button" className="btn btn--soft" onClick={() => save(null)}>Remove</button>
            : <button type="button" className="btn btn--soft" onClick={onClose}>Skip</button>}
          <button type="submit" className="btn btn--primary" disabled={!valid || saved === days}>Save</button>
        </div>
      </form>
    </BottomSheet>
  )
}
