import { useState } from 'react'
import { Drop } from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { periodDate } from '../engine/cycleHistory.js'
import { FLOW_OPTIONS } from '../lib/trackingPreferences.js'
import { Chip } from './ui.jsx'
import { periodLinkForDate } from '../engine/periodLinks.js'
import BottomSheet from './BottomSheet.jsx'

export default function PeriodDaySheet({ dateKey, onClose, onSave }) {
  const { state, dispatch } = useStore()
  const day = state.periodLogs[dateKey]
  const today = dateKeyLocal()
  const recorded = day?.period === true || (day?.period === undefined && state.dailyLogs[dateKey]?.period === true)
  const [period, setPeriod] = useState(recorded ? true : day?.status === 'not_period' ? false : null)
  const [flow, setFlow] = useState(day?.flow || '')
  const isToday = dateKey === today
  const [linkEdit, setLinkEdit] = useState(null)
  const link = period === true ? periodLinkForDate(state.periodLogs, dateKey) : null
  const edited = link && linkEdit?.dateKey === dateKey && linkEdit.previous === link.previous
  const linked = edited ? linkEdit.linked : link?.linked
  const canSave = period !== null && dateKey <= today

  function save() {
    if (!canSave) return
    const periodChoices = edited && linked !== link.linked ? { [dateKey]: linked ? 'same' : 'new' } : undefined
    dispatch({ type: 'UPDATE_PERIOD_STATUS', dateKey, period, periodChoices, periodPromptAnswered: true, flow: period ? flow : '' })
    onSave()
  }

  return (
    <BottomSheet title={isToday ? `Today · ${periodDate(dateKey)}` : periodDate(dateKey, true)}
      eyebrow={recorded ? 'Update period' : 'Log period'} onClose={onClose}>
      <fieldset className="cycle-question">
        <legend>{isToday ? 'Are you on your period today?' : 'Was this a period day?'}</legend>
        <div>
          <Chip selected={period === true} onClick={() => setPeriod(true)}>Yes</Chip>
          <Chip selected={period === false} onClick={() => setPeriod(false)}>No</Chip>
        </div>
      </fieldset>
      {period === true && (
        <fieldset className="cycle-question">
          <legend>Flow <span>Optional</span></legend>
          <div>
            {FLOW_OPTIONS.map(({ label, value }, index) => (
              <Chip key={value} selected={flow === value} onClick={() => setFlow(flow === value ? '' : value)}>
                <Drop size={18} weight={['regular', 'duotone', 'fill'][index]} aria-hidden="true" />
                {label}
              </Chip>
            ))}
          </div>
        </fieldset>
      )}
      {link && (
        <label className="profile-toggle-row period-link">
          <strong>Same period as {periodDate(link.previous)}</strong>
          <button type="button" className="profile-switch" role="switch" aria-checked={linked}
            onClick={() => setLinkEdit({ dateKey, previous: link.previous, linked: !linked })}><span /></button>
        </label>
      )}
      {recorded && period === false && <p className="cycle-note">Saving removes this period day and its flow. Your check-in stays saved.</p>}
      <div className="bottom-sheet__actions">
        <button type="button" className="btn btn--soft" onClick={onClose}>Cancel</button>
        <button type="button" className="btn btn--primary" onClick={save} disabled={!canSave}>
          {recorded ? 'Save changes' : period === false ? 'Save' : 'Save date'}
        </button>
      </div>
    </BottomSheet>
  )
}
