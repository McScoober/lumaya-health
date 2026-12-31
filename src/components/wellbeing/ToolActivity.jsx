import { useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowCounterClockwise, CaretLeft, CaretRight, Eye, EyeSlash, Pause, Play, SkipForward, Star,
} from '@phosphor-icons/react'
import BottomSheet from '../BottomSheet.jsx'
import { clockLabel, durationLabel, toolOptions } from '../../lib/quickTools.js'
import { readPilotConsent, recordPilotMetric } from '../../lib/pilotMetrics.js'
import { features } from '../../config/features.js'
import { SetupChoices, SoundChoices, TemporaryNote } from './ActivityOptions.jsx'
import ActivityScene from './ActivityScene.jsx'
import ResetScene from './ResetScene.jsx'
import useAmbience from './useAmbience.js'
import useToolSession from './useToolSession.js'

const NOTICE = [
  ['Look around', 'Find three colours near you.'],
  ['Listen', 'Notice two sounds, near or far.'],
  ['Feel', 'Notice one thing touching your skin.'],
  ['Take a moment', 'Rest your eyes on something still.'],
]
const MOVES = {
  shoulders: ['Shoulder rolls', 'Let your shoulders drop. Slowly roll them back.'],
  reach: ['Gentle reach', 'Reach forward a little, then bring your arms back.'],
  feet: ['Foot presses', 'Gently press both feet into the floor and release.'],
  rest: ['Rest a little', 'Let your arms rest and soften your shoulders.'],
}

function movement(settings, left) {
  const choices = toolOptions.move.move
  const start = choices.indexOf(settings.move)
  const step = Math.min(3, Math.floor((settings.seconds - left) / 30))
  return step === 3 ? 'rest' : choices[(start + step) % choices.length]
}

function activityCopy(settings, session, task) {
  const { id, mode, seconds } = settings
  const { complete, early, setup, left } = session
  if (complete) {
    if (id === 'wind-down') return ['Good night.']
    if (id === 'reset') return ['A moment for you.']
    if (id === 'focus' && !early) {
      const length = { 300: 'Five', 600: 'Ten', 900: 'Fifteen' }[seconds]
      return [`${length} minutes, made yours.`]
    }
    return ['Done for now.']
  }
  if (id === 'reset') {
    if (mode === 'notice') return setup
      ? ['Notice your surroundings', 'Find three colours, two sounds and one thing you can feel.']
      : NOTICE[Math.floor((seconds - left) / 15)]
    if (mode === 'trace') return ['Trace the petals', 'Glide along the path at your own pace.']
    return ['Follow the light', 'Watch the glow or trace along with your finger.']
  }
  if (id === 'focus') {
    return setup
      ? ['One small task', 'Pick a first step, like opening your notes.']
      : [task.trim() || 'One thing at a time']
  }
  if (id === 'wind-down') {
    return setup
      ? ['A quiet ending', 'Put your phone down after you start. The scene and sound fade on their own.']
      : ['Rest your eyes', 'You can put your phone down now.']
  }
  return MOVES[movement(settings, left)]
}

function Scene({ settings, session }) {
  if (settings.id === 'reset') {
    return <ResetScene key={`${settings.mode}-${session.setup}`} settings={settings} session={session} />
  }
  const move = settings.id === 'move' ? movement(settings, session.left) : undefined
  return <ActivityScene settings={settings} session={session} move={move} />
}

function Feedback({ id }) {
  const [answer, setAnswer] = useState('')
  if (!features.pilotMode || !readPilotConsent().feedback) return null
  const metric = id === 'wind-down' ? 'wind_down' : id
  return (
    <div className="tool-feedback">
      {answer ? <span role="status">Thanks for letting us know.</span> : <>
        <span>Did this help?</span>
        {['Yes', 'Not today'].map(label => (
          <button type="button" key={label} onClick={() => {
            setAnswer(label)
            void recordPilotMetric(`feedback_${metric}_${label === 'Yes' ? 'helpful' : 'not_today'}`)
          }}>{label}</button>
        ))}
      </>}
    </div>
  )
}

export default function ToolActivity({ tool, back, backLabel, initial, saved, saveShortcut, message }) {
  const [settings, setSettings] = useState(initial)
  const [task, setTask] = useState('')
  const [note, setNote] = useState('')
  const [leaving, setLeaving] = useState(false)
  const [hiddenTime, setHiddenTime] = useState(false)
  const [showMessage, setShowMessage] = useState(false)
  const root = useRef(null)
  const session = useToolSession(settings)
  const ambience = useAmbience(session.running)
  const { setup, running, paused, complete, left, deadline, act } = session
  const { id, seconds, sound } = settings
  const move = id === 'move'
  const notice = settings.mode === 'notice'
  const night = id === 'wind-down'
  const focus = id === 'focus'
  const active = running || paused
  const pinned = saved && Object.keys(settings).every(key => settings[key] === saved[key])
  const [title, prompt] = activityCopy(settings, session, task)
  const step = notice ? 15 : 30
  const hasNext = (notice || move) && left > step
  const multiple = (move || notice) && seconds > step

  useEffect(() => {
    if (!showMessage) return
    const timeout = setTimeout(() => setShowMessage(false), 2600)
    return () => clearTimeout(timeout)
  }, [showMessage, message])

  useEffect(() => {
    // Starting after typing a note should bring the scene back into view.
    root.current.scrollTop = 0
  }, [setup, complete])

  function change(values) {
    setSettings(previous => ({ ...previous, ...values }))
    setShowMessage(false)
  }

  function chooseMove(offset) {
    const choices = toolOptions.move.move
    change({ move: choices[(choices.indexOf(settings.move) + offset + choices.length) % choices.length] })
  }

  function play() {
    setShowMessage(false)
    if (sound) void ambience.play(sound, paused ? session.remainingMs : seconds * 1000, night)
    act(paused ? 'resume' : 'start')
  }

  function changeSound(next) {
    if (sound === next && !ambience.unavailable) return
    change({ sound: next })
    if (running) void ambience.play(next, deadline - Date.now(), night)
  }

  function goBack() {
    if (!active) return back()
    if (running) act('pause')
    setLeaving(true)
  }

  return (
    <div ref={root} className="screen screen--branded tool-activity" data-tool={id}
      data-night={night && !setup} data-state={setup ? 'setup' : complete ? 'complete' : paused ? 'paused' : 'playing'}>
      <header className="masthead tool-activity__header">
        <div className="tool-activity__bar">
          <button type="button" onClick={goBack}><ArrowLeft size={18} aria-hidden="true" /> {backLabel}</button>
          {(setup || (complete && !night)) && (
            <button className="tool-shortcut" type="button" aria-pressed={!!pinned}
              title={pinned ? 'Remove shortcut' : 'Save these settings in Wellbeing'}
              onClick={() => { saveShortcut(settings, pinned); setShowMessage(true) }}>
              <Star size={17} weight={pinned ? 'fill' : 'regular'} aria-hidden="true" />
              {pinned ? 'Shortcut saved' : saved ? 'Update shortcut' : 'Set shortcut'}
            </button>
          )}
          {active && <button type="button" onClick={() => act('finish')}>End</button>}
        </div>
        <h1>{tool.title}</h1>
      </header>

      <main className="tool-activity__body">
        {showMessage && <div className="tool-toast" role="status">{message}</div>}
        <div className="tool-feature">
          <div className="tool-scene">
            <Scene settings={settings} session={session} />
          </div>
          {active && !(focus && hiddenTime) && (
            <div className="tool-progress" aria-hidden="true">
              <span style={{ width: `${session.progress * 100}%` }} />
            </div>
          )}
          <div className="tool-caption">
            {move && setup && <button type="button" aria-label="Previous movement" onClick={() => chooseMove(-1)}><CaretLeft size={19} /></button>}
            <div aria-live={night && complete ? 'off' : 'polite'} aria-atomic="true">
              {multiple && active && <small>{move ? 'Move' : 'Prompt'} {Math.floor((seconds - left) / step) + 1} of {seconds / step}</small>}
              <h2>{title}</h2>
              {prompt && <p>{prompt}</p>}
            </div>
            {move && setup && <button type="button" aria-label="Next movement" onClick={() => chooseMove(1)}><CaretRight size={19} /></button>}
          </div>
        </div>
        {active && (
          <div className="tool-clock">
            {(!focus || !hiddenTime) && <output aria-label="Time remaining" aria-live="off">{clockLabel(left)}</output>}
            {focus && (
              <button type="button" className="tool-clock__toggle" onClick={() => setHiddenTime(value => !value)}
                aria-label={hiddenTime ? 'Show timer' : 'Hide timer'}>
                {hiddenTime ? <><Eye size={18} aria-hidden="true" /> Show timer</> : <EyeSlash size={19} aria-hidden="true" />}
              </button>
            )}
            {paused && multiple && <span role="status">Paused</span>}
            {!paused && multiple && <span>{(left - 1) % step + 1} sec left in this {move ? 'move' : 'prompt'}</span>}
          </div>
        )}
        {setup && <SetupChoices settings={settings} onChange={change} />}
        {!complete && sound && <SoundChoices settings={settings} onChange={changeSound} />}
        {active && sound && sound !== 'off' && ambience.unavailable && (
          <p className="tool-hint" role="status">Sound is unavailable. You can continue quietly.</p>
        )}
        {!complete && (
          <div className="tool-actions">
            <button type="button" className="btn btn--primary" onClick={running ? () => act('pause') : play}>
              {running ? <Pause size={18} weight="fill" aria-hidden="true" /> : <Play size={18} weight="fill" aria-hidden="true" />}
              {setup ? `Start ${durationLabel(seconds)}` : running ? 'Pause' : 'Resume'}
            </button>
            {active && (move || hasNext) && (
              <button type="button" className="btn btn--ghost" onClick={() => act('skip', step)}>
                <SkipForward size={17} aria-hidden="true" /> {move ? 'Skip' : 'Next'}
              </button>
            )}
          </div>
        )}
        {move && !complete && <p className="tool-hint">{setup && multiple ? 'Three moves and a rest. ' : ''}Skip anything uncomfortable.</p>}
        {setup && focus && <TemporaryNote task value={task} onChange={setTask} />}
        {((active && focus) || (setup && night)) && <TemporaryNote value={note} onChange={setNote} />}
        {complete && !night && <>
          {focus && note.trim() && <section className="tool-thought">
            <strong>Your thought</strong><p>{note}</p><small>Clears when you leave this tool.</small>
          </section>}
          <div className="tool-actions">
            <button type="button" className="btn btn--primary" onClick={back}>Done</button>
            <button type="button" className="btn btn--ghost" onClick={() => act('setup')}>
              <ArrowCounterClockwise size={18} aria-hidden="true" /> Try again
            </button>
          </div>
          <Feedback id={id} />
        </>}
      </main>
      {leaving && (
        <BottomSheet title={`Leave ${tool.title}?`} className="tool-exit" onClose={() => setLeaving(false)}>
          <p>The timer is paused.{(task.trim() || note.trim()) && ' Your text will clear when you leave.'}</p>
          <div className="tool-actions">
            <button type="button" className="btn btn--primary" onClick={() => setLeaving(false)}>Stay</button>
            <button type="button" className="btn btn--ghost" onClick={back}>Leave</button>
          </div>
        </BottomSheet>
      )}
    </div>
  )
}
