import { useState } from 'react'
import { ArrowRight } from '@phosphor-icons/react'
import { PLANNING_MONTHS } from '../engine/periodForecast.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { useStore } from '../state/store.jsx'
import InfoButton from './InfoButton.jsx'
import UsualCycleLength from './UsualCycleLength.jsx'

function briefDate(date, year = false) {
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(year && { year: 'numeric' }) })
}

function dateRange(window, year = false) {
  return briefDate(window.earliestStart) + ' – ' + briefDate(window.latestStart, year)
}

function estimateHeading(mode, window, month) {
  if (mode === 'off') return 'Start estimates paused'
  if (mode === 'no-start') return 'No estimated start yet'
  if (mode === 'needs-length') return 'When might your next period start?'
  if (mode === 'past') return 'The last estimate has passed'
  if (mode === 'uncertain') return 'Timing is hard to predict'
  if (!window) return month ? 'No estimated start in ' + month.toLocaleDateString(undefined, { month: 'long' })
    : 'No estimated start yet'
  const label = mode === 'initial' ? 'Rough estimate' : mode === 'variable' ? 'Possible start' : 'Estimated start'
  return label + ' · ' + dateRange(window)
}

function estimateExplanation({ planningMode: mode, intervalCount }, usual) {
  if (mode === 'off') return 'Estimates for your next period start are paused while birth control tracking is on.'
  if (mode === 'no-start') return 'Add the first day of your last period to get started.'
  if (mode === 'needs-length') return 'Enter your usual cycle length for a rough estimate, or wait until you’ve logged more periods.'
  if (mode === 'past') return 'The estimated dates have passed. Maisie waits for you to log a new period before estimating again.'
  if (mode === 'uncertain') return 'The gaps between period starts vary too much for an estimate. You can check whether nearby dates were part of the same period.'
  if (mode === 'initial') return `This rough estimate uses the ${usual}-day cycle you entered. It covers only your next period.`
  const basis = `Based on ${intervalCount} recorded ${intervalCount === 1 ? 'cycle' : 'cycles'}.`
  if (mode === 'variable') return basis + ' The range is wider because your cycle lengths vary.'
  if (mode === 'limited') return basis + ' There’s only enough information to estimate the next start.'
  return basis + ` Estimates cover the next ${PLANNING_MONTHS} months.`
}

export default function PeriodEstimate({ forecast, visibleEstimate, futureMonth, onSelectDate, onReview, today }) {
  const { state } = useStore()
  const [editingLength, setEditingLength] = useState(false)
  const { calendarWindows: windows, planningMode: mode, possibleMissedLog: gap } = forecast
  const heading = estimateHeading(mode, futureMonth ? visibleEstimate : visibleEstimate || windows[0], futureMonth)
  const following = futureMonth && !visibleEstimate && windows.find(item => item.earliestStart > futureMonth)
  const usual = state.profile.usualCycleLength
  const offerLength = mode === 'needs-length' || mode === 'initial'
  const review = mode !== 'off' && mode !== 'extended' && mode !== 'initial'
  const lengthLabel = usual ? 'Edit usual cycle length' : 'Add usual cycle length'
  const reviewLabel = mode === 'no-start' ? 'Add period dates' : 'Review dates'
  return (
    <div className="period-estimate">
      <div className="period-estimate__heading">
        <div aria-live="polite">
          <strong>{heading}</strong>
          {following && <small>Next estimate · {dateRange(following, true)}</small>}
        </div>
        <InfoButton title="About period estimates">{close => <>
          <p>{estimateExplanation(forecast, usual)}</p>
          <p>Pink dotted circles show when a period you logged might continue. Only days you confirm are recorded.</p>
          {windows.length > 0 && <p>Empty dotted circles show when your next period might start.{windows.length > 1 && ' Lighter dots mark later, less certain estimates.'}</p>}
          {windows.length > 0 && (
            <div>
              {windows.map(window => (
                <button key={window.number} className="cycle-list-row" type="button"
                  onClick={() => {
                    close()
                    const first = dateKeyLocal(window.earliestStart)
                    onSelectDate(first < today ? today : first)
                  }}>
                  <span>{dateRange(window, true)}</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
          {mode !== 'off' && <>
            {forecast.excludedCount > 0 && <p>{forecast.excludedCount === 1 ? 'One cycle is' : `${forecast.excludedCount} cycles are`} excluded from estimates. You can include them again in Review dates.</p>}
            {gap && mode !== 'uncertain' && <button className="cycle-list-row" type="button"
              onClick={() => { close(); onSelectDate(dateKeyLocal(gap.suggestedStart)) }}>
              <span>Check the gap from {briefDate(new Date(gap.from + 'T12:00:00'))} to {briefDate(new Date(gap.to + 'T12:00:00'))}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>}
            {forecast.periodLength && <p>You typically logged {forecast.periodLength} {forecast.periodLength === 1 ? 'day' : 'days'} of bleeding across {forecast.completedPeriodCount} period records.</p>}
            <div>
              {(offerLength || usual) && <button className="cycle-list-row" type="button"
                onClick={() => { close(); setEditingLength(true) }}>{lengthLabel}<ArrowRight size={16} aria-hidden="true" /></button>}
              <button className="cycle-list-row" type="button" onClick={() => { close(); onReview() }}>
                {reviewLabel}<ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          </>}
        </>}</InfoButton>
      </div>
      {offerLength && <button type="button" aria-haspopup="dialog" onClick={() => setEditingLength(true)}>
        {lengthLabel}<ArrowRight size={17} aria-hidden="true" />
      </button>}
      {review && <button type="button" onClick={onReview}>
        {reviewLabel}<ArrowRight size={17} aria-hidden="true" />
      </button>}
      {editingLength && <UsualCycleLength onClose={() => setEditingLength(false)} />}
    </div>
  )
}
