import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { CaretRight, FlowerLotus, MoonStars, PersonArmsSpread, Star, Target, Waves } from '@phosphor-icons/react'
import ActivityLink from '../components/ActivityLink.jsx'
import Masthead from '../components/Masthead.jsx'
import ToolActivity from '../components/wellbeing/ToolActivity.jsx'
import useShortcuts from '../components/wellbeing/useShortcuts.js'
import { durationLabel, toolSettings } from '../lib/quickTools.js'
import '../styles/quick-tools.css'

const TOOLS = [
  { id: 'reset', title: 'Reset', description: 'Trace or follow a light', Icon: Waves },
  { id: 'focus', title: 'Focus', description: 'Start one small task', Icon: Target },
  { id: 'wind-down', title: 'Wind down', description: 'Put your phone down', Icon: MoonStars },
  { id: 'move', title: 'Move', description: 'Try a seated stretch', Icon: PersonArmsSpread },
]

function ToolArt({ id, Icon }) {
  // Keep the line drawings from the Quick tools preview.
  if (id === 'reset' || id === 'move') {
    return (
      <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor"
        strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {id === 'reset'
          ? <><circle cx="12" cy="12" r="9" /><path d="M6 13q4-6 7-2t6-1M6 17q4-6 7-2t6-1" /></>
          : <><circle cx="12" cy="4.5" r="2.3" /><path d="M3 7q9 5 18 0m-9 3v4m-6 7 6-7 6 7" /></>}
      </svg>
    )
  }
  return <Icon size={26} weight="bold" aria-hidden="true" />
}

function shortcutDescription(settings, description) {
  if (!settings) return description
  if (settings.mode === 'notice') return 'Notice what’s around you'
  if (settings.mode === 'trace') return 'Trace at your own pace'
  if (settings.id === 'move') {
    const position = settings.position === 'standing' ? 'Standing' : 'Seated'
    const moveName = { shoulders: 'shoulder rolls', reach: 'reach', feet: 'foot presses' }
    return position + ' ' + (settings.seconds === 120 ? 'routine' : moveName[settings.move])
  }
  if (settings.sound === 'rain') return 'With soft rain'
  if (settings.sound === 'waves') return 'With ocean waves'
  return description
}

export function WellbeingTools() {
  const { shortcuts } = useShortcuts()

  return (
    <>
      <Link to="/learn/tools" state={{ fromTopic: true }}>
        <FlowerLotus size={18} aria-hidden="true" /> Quick tools
      </Link>
      {shortcuts.length > 0 && (
        <nav className="wellbeing-go-tos" aria-label="Your shortcuts">
          {shortcuts.map(({ id, seconds }) => {
            const { title, Icon } = TOOLS.find(tool => tool.id === id)
            return (
              <ActivityLink key={id} tool={id} state={{ shortcut: true }}>
                <Icon size={17} aria-hidden="true" />{title} · {durationLabel(seconds)}
              </ActivityLink>
            )
          })}
        </nav>
      )}
    </>
  )
}

export function QuickTools() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const { shortcuts } = useShortcuts()

  return (
    <main className="screen screen--pad-bottom screen--branded quick-tools">
      <Masthead title="Quick tools" eyebrow="Wellbeing" backLabel={state?.fromHome ? 'Back to Home' : 'Back to Learn'}
        onBack={() => state?.fromHome || state?.fromTopic ? navigate(-1) : navigate('/learn', { replace: true })} />
      <nav className="quick-tools__list" aria-label="Choose an activity">
        {TOOLS.map(({ id, title, description, Icon }) => {
          const saved = shortcuts.find(item => item.id === id)
          const settings = saved ?? toolSettings(id)
          return (
            <ActivityLink key={id} className="quick-tools__row" tool={id} state={{ fromTools: true, shortcut: !!saved }}>
              <span className="quick-tools__icon" data-tool={id}><ToolArt id={id} Icon={Icon} /></span>
              <span className="quick-tools__name">
                <strong>{title}{saved && <Star weight="fill" size={14} aria-label="Saved shortcut" />}</strong>
                <small>{shortcutDescription(saved, description)}</small>
              </span>
              <span className="quick-tools__duration">{durationLabel(settings.seconds)}</span>
              <CaretRight size={15} aria-hidden="true" />
            </ActivityLink>
          )
        })}
      </nav>
    </main>
  )
}

export function WellbeingTool() {
  const { tool: id } = useParams()
  const { state } = useLocation()
  const navigate = useNavigate()
  const tool = TOOLS.find(item => item.id === id)
  const { shortcuts, save, message } = useShortcuts()
  const saved = shortcuts.find(item => item.id === id)
  function back() {
    if (state?.fromActivityLink) navigate(-1)
    else navigate('/learn/tools', { replace: true })
  }

  if (!tool) {
    return <div className="screen"><p>This tool is unavailable.</p>
      <button type="button" className="btn btn--ghost" onClick={back}>Back to Quick tools</button>
    </div>
  }
  return (
    <ToolActivity key={id} tool={tool} back={back}
      backLabel={state?.fromActivityLink && !state.fromTools ? 'Back' : 'Quick tools'}
      initial={toolSettings(id, state?.shortcut ? saved : null)} saved={saved}
      saveShortcut={save} message={message} />
  )
}
