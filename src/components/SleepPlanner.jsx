import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useOutletContext } from 'react-router-dom'
import { ArrowRight, CaretDown, Minus, MoonStars, Plus } from '@phosphor-icons/react'
import { clockValue, planNight, timeInBed } from '../content/learn/sleepPlan.js'
import ActivityLink from './ActivityLink.jsx'

const clock = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' })

function durationLabel(duration) {
  const hours = Math.floor(duration / 60)
  const minutes = duration % 60
  return [hours && hours + 'h', minutes && minutes + 'm'].filter(Boolean).join(' ')
}

function missingTime(wake, bedInput) {
  if (!wake) return 'Choose a wake-up time.'
  if (bedInput === '') return 'Choose a bedtime.'
  if (bedInput === wake) return 'Choose two different times.'
  return 'The clock skips that time. Pick a different time.'
}

function TimeField({ label, value, onChange, disabled }) {
  const update = event => onChange(event.currentTarget.value)
  return (
    <label>{label}
      <input type="time" value={value} onInput={update} onChange={update} disabled={disabled} />
    </label>
  )
}

function NightSky() {
  return (
    <svg className="sleep-sky__art" viewBox="0 0 340 132" preserveAspectRatio="none" aria-hidden="true">
      <g fill="#fff1c9">
        <path d="M31 12a11 11 0 1 0 11 15A13 13 0 0 1 31 12Z" />
        <path d="M292 12q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5M152 23q0 4 4 4-4 0-4 4 0-4-4-4 4 0 4-4" />
        <circle cx="63" cy="21" r="1.2" /><circle cx="118" cy="14" r=".9" />
        <circle cx="211" cy="18" r="1.2" /><circle cx="249" cy="28" r=".9" />
        <circle cx="314" cy="30" r="1.2" /><circle cx="185" cy="10" r=".8" />
      </g>
      <path fill="#79608a" d="M0 102Q35 90 82 104T171 111Q201 112 245 99T340 102V132H0Z" />
      <path fill="#554674" d="M0 98Q31 95 87 111T214 112Q255 106 297 115T340 107V132H0Z" />
      <path fill="#392f57" d="M0 113C54 103 81 130 156 124S273 118 340 92V132H0Z" />
    </svg>
  )
}

function TimeStepper({ label, value, onChange, step, min, max }) {
  return (
    <div role="group" aria-label={label}>
      {label}
      <div className="sleep-stepper">
        <button type="button" aria-label={`Reduce ${label.toLowerCase()} by ${step} minutes`}
          disabled={value - step < min} onClick={() => onChange(value - step)}>
          <Minus size={16} weight="bold" aria-hidden="true" />
        </button>
        <output>{durationLabel(value)}</output>
        <button type="button" aria-label={`Increase ${label.toLowerCase()} by ${step} minutes`}
          disabled={value + step > max} onClick={() => onChange(value + step)}>
          <Plus size={16} weight="bold" aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}

export default function SleepPlanner() {
  const { sleepPlan: [settings, setSettings] } = useOutletContext()
  const { pathname } = useLocation()
  const panelId = useId()
  const panel = useRef(null)
  const [editing, setEditing] = useState(false)
  const [now, setNow] = useState(() => new Date())
  const [bedInput, setBedInput] = useState(null)
  const { wake, duration, lead } = settings

  useLayoutEffect(() => {
    if (editing) panel.current.scrollIntoView({ block: 'nearest' })
  }, [editing])

  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = setInterval(refresh, 30000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])

  function update(changes) {
    setBedInput(null)
    setSettings(previous => ({ ...previous, ...changes }))
  }

  function editBed(value) {
    const minutes = timeInBed(value, wake, now)
    if (minutes) update({ duration: minutes })
    else setBedInput(value)
  }

  const plan = bedInput === null && planNight(settings, now)
  const bed = plan ? clockValue(plan.bed) : ''
  return (
    <div className="sleep-planner">
      <div className="sleep-times">
        <TimeField label="Wake up at" value={wake} onChange={value => update({ wake: value })} />
        <TimeStepper label="Time in bed" value={duration} step={30} min={1} max={1439}
          onChange={value => update({ duration: value })} />
      </div>
      <div className="sleep-sky" role="status" aria-atomic="true">
        <NightSky />
        {plan ? <>
          <div>Wind down<strong>{clock.format(plan.windDown)}</strong></div>
          <ArrowRight size={18} aria-hidden="true" />
          <div>Bedtime<strong>{clock.format(plan.bed)}</strong></div>
        </> : <span>{missingTime(wake, bedInput)}</span>}
      </div>
      {plan && plan.remaining < duration && (
        <p className="sleep-planner__now">If you go to bed now, you have {durationLabel(plan.remaining)} until wake-up.</p>
      )}
      <div className="sleep-planner__actions">
        <button type="button" aria-expanded={editing} aria-controls={panelId}
          onClick={() => { setBedInput(null); setEditing(!editing) }}>
          Adjust times <CaretDown size={15} weight="bold" aria-hidden="true" />
        </button>
        <ActivityLink className="btn btn--primary" tool="wind-down"
          state={{ fromTiredness: pathname === '/learn/answers/tiredness' }}>
          <MoonStars size={17} weight="duotone" aria-hidden="true" /> Wind down now
        </ActivityLink>
      </div>
      <div id={panelId} ref={panel} hidden={!editing} className="sleep-planner__edit">
        <div className="sleep-times">
          <TimeField label="Bedtime" value={bedInput ?? bed} onChange={editBed} disabled={!wake} />
          <TimeStepper label="Wind-down time" value={lead} step={15} min={15} max={120}
            onChange={value => update({ lead: value })} />
        </div>
        <p>This plan won’t set an alarm or log sleep.</p>
      </div>
    </div>
  )
}
