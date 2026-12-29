import { useRef, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { CaretRight, Check } from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { saveLabel } from '../lib/saveStatus.js'
import MoodPicker from './MoodPicker.jsx'
import { moodFields, moodFromLog } from '../lib/dailyMood.js'
import { dailySymptomOptions, trackingModulesFromProfile } from '../lib/trackingPreferences.js'
import { recordPilotMetric } from '../lib/pilotMetrics.js'
import { Chip } from './ui.jsx'

export default function CheckInStart({ dateKey, log }) {
  const navigate = useNavigate()
  const { state, dispatch, syncStatus } = useStore()
  const { draft, setDraft } = useOutletContext()
  const pending = draft?.dateKey === dateKey ? draft : null
  const started = useRef(Boolean(pending))
  const [expanded, setExpanded] = useState(false)
  const savedMood = moodFromLog(log)
  const savedSymptoms = log.symptoms || []
  const mood = pending ? pending.mood : savedMood
  const symptoms = pending?.symptoms ?? savedSymptoms
  const visibleSymptoms = dailySymptomOptions(trackingModulesFromProfile(state.profile))
  const selected = visibleSymptoms.filter((item) => symptoms.includes(item))
  const options = visibleSymptoms.filter((item, index) => index < 4 || selected.includes(item))
  const moodChanged = mood?.key !== savedMood?.key
  const symptomsChanged = symptoms.length !== savedSymptoms.length ||
    symptoms.some((symptom) => !savedSymptoms.includes(symptom))
  const changed = moodChanged || symptomsChanged

  function start() {
    if (!started.current && !log.checkinCompleted) void recordPilotMetric('checkin_started')
    started.current = true
  }

  function choose(mood) {
    start()
    setDraft({ dateKey, mood, symptoms })
  }

  function toggleSymptom(item) {
    start()
    const next = symptoms.includes(item) ? symptoms.filter((s) => s !== item) : [...symptoms, item]
    setDraft({ dateKey, mood, symptoms: next })
  }

  function save() {
    dispatch({
      type: 'LOG_DAILY', dateKey,
      ...(moodChanged ? { ...moodFields(mood), clearOptionalFields: ['mood'] } : {}),
      ...(symptomsChanged ? { symptoms } : {}),
    })
    if (!log.checkinCompleted) void recordPilotMetric('checkin_completed')
    setDraft(null)
    setExpanded(false)
  }

  return (
    <section className="checkin-start" aria-labelledby="feeling-title">
      <div className="checkin-start__heading">
        <h2 id="feeling-title">How’s today feeling?</h2>
        <span role="status" data-save-state={syncStatus.state}>
          {!changed && log.checkinCompleted && <>
            {syncStatus.state === 'synced' && <Check size={14} weight="bold" aria-hidden="true" />}
            {saveLabel(syncStatus)}
          </>}
        </span>
      </div>
      <MoodPicker labelledBy="feeling-title" mood={mood} onChange={choose} />
      <div className="checkin-start__actions">
        {options.length > 0 && (
          <button type="button" aria-expanded={expanded} aria-controls="quick-symptoms"
            onClick={() => setExpanded(!expanded)}>
            {expanded ? 'Hide symptoms' : selected.length ? `Symptoms (${selected.length})` : 'Add symptoms'}
            <CaretRight size={15} weight="duotone" aria-hidden="true" />
          </button>
        )}
        <button type="button" onClick={() => { start(); navigate('/log') }}>
          Full check-in
          <CaretRight size={15} weight="duotone" aria-hidden="true" />
        </button>
      </div>
      <div id="quick-symptoms" hidden={!expanded}>
        <div className="checkin-start__symptoms">
          {options.map((item) => (
            <Chip key={item} selected={symptoms.includes(item)} onClick={() => toggleSymptom(item)}>
              {item}
            </Chip>
          ))}
        </div>
      </div>
      {changed && (
        <button className="btn btn--primary btn--block checkin-start__save" type="button" onClick={save}>
          {log.checkinCompleted ? 'Save changes' : 'Save check-in'}
        </button>
      )}
    </section>
  )
}
