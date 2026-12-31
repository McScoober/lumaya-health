import { CaretDown, CloudRain, NotePencil, SpeakerSlash, Waves } from '@phosphor-icons/react'
import { durationLabel, toolOptions } from '../../lib/quickTools.js'

const sounds = {
  off: ['Quiet', SpeakerSlash],
  rain: ['Rain', CloudRain],
  waves: ['Waves', Waves],
}

function Choices({ label, values, selected, onSelect, children }) {
  return (
    <div role="group" aria-label={label} className="tool-choices">
      {values.map(value => (
        <button type="button" key={value} aria-pressed={selected === value} onClick={() => onSelect(value)}>
          {children(value)}
        </button>
      ))}
    </div>
  )
}

export function SoundChoices({ settings, onChange }) {
  return (
    <Choices label="Ambient sound" values={toolOptions[settings.id].sound} selected={settings.sound} onSelect={onChange}>
      {value => {
        const [label, Icon] = sounds[value]
        return <><Icon size={17} aria-hidden="true" />{label}</>
      }}
    </Choices>
  )
}

export function SetupChoices({ settings, onChange }) {
  const options = toolOptions[settings.id]
  return (
    <>
      {options.mode && (
        <Choices label="Reset style" values={options.mode} selected={settings.mode} onSelect={mode => onChange({ mode })}>
          {mode => ({ follow: 'Follow light', trace: 'Trace', notice: 'Notice' })[mode]}
        </Choices>
      )}
      {options.position && (
        <Choices label="Position" values={options.position} selected={settings.position} onSelect={position => onChange({ position })}>
          {value => value === 'seated' ? 'Seated' : 'Standing'}
        </Choices>
      )}
      {options.seconds.length > 1 && (
        <Choices label="Duration" values={options.seconds} selected={settings.seconds} onSelect={seconds => onChange({ seconds })}>
          {durationLabel}
        </Choices>
      )}
    </>
  )
}

export function TemporaryNote({ task, value, onChange }) {
  const title = task ? 'Name your task' : 'Jot down a thought'
  return (
    <details className="tool-note">
      <summary>
        <NotePencil size={18} aria-hidden="true" />
        {value ? (task ? 'Edit task' : 'View thought') : title}
        <CaretDown size={15} aria-hidden="true" />
      </summary>
      {task ? (
        <input aria-label={title} className="input" value={value} maxLength={80} autoComplete="off"
          onChange={event => onChange(event.target.value)} placeholder="e.g. Read one page" />
      ) : (
        <textarea aria-label={title} className="input" value={value} maxLength={400} autoComplete="off"
          onChange={event => onChange(event.target.value)} rows={3} placeholder="What can wait until later?" />
      )}
      <small>Clears when you leave this tool.</small>
    </details>
  )
}
