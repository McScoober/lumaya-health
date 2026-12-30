import { useEffect, useState } from 'react'
import { ClipboardText } from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { supabase } from '../lib/supabase.js'
import { accountCanUseFounderProfiles } from '../lib/founderTestAccess.js'
import { loadedFounderProfile } from '../lib/founderHistory.js'
import { recordedPeriodLogs } from '../lib/trackerRecords.js'
import { DEEP_QUESTIONS } from '../data/questions.js'

const questionLabels = Object.fromEntries(DEEP_QUESTIONS.filter(q => q.text).map(q => [q.key, q.text]))
const labels = {
  lastStart: 'Last recorded period start', prevStart: 'Previous period start', lastEnd: 'Last recorded period end',
  pain: 'Pain (0–10)', painNrs: 'Pain (0–10)', vibe: 'Mood rating (1–5)', energy: 'Energy (1–5)',
  period: 'Period logged', periodStart: 'Period started', checkinCompleted: 'Check-in completed',
  school: 'School', activity: 'Activities', plans: 'Plans', fine: 'No effect',
  full: 'Full relief', partial: 'Partial relief', none: 'None', some: 'Some', a_lot: 'A lot',
}
function label(key) {
  return labels[key] || key.replace(/([a-z])([A-Z])/g, '$1 $2').replaceAll('_', ' ').replace(/^./, c => c.toUpperCase())
}
function Records({ data, questions = false }) {
  const entries = Object.entries(data || {}).filter(([, value]) => value !== undefined)
  return <dl className="founder-history__records">{entries.map(([key, value]) => (
    <div key={key}>
      <dt>{questions ? questionLabels[key] || label(key) : label(key)}</dt>
      <dd>{value === null ? 'Not answered'
        : Array.isArray(value) ? value.length ? value.map(item => typeof item === 'string' ? label(item) : JSON.stringify(item)).join(', ') : 'None selected'
        : typeof value === 'object' ? <Records data={value} />
        : typeof value === 'boolean' ? value ? 'Yes' : 'No'
        : String(value)}</dd>
    </div>
  ))}</dl>
}
function Days({ title, logs }) {
  const dates = Object.keys(logs || {}).sort().reverse()
  return <section>
    <h3>{title} · {dates.length}</h3>
    {!dates.length && <p>No entries recorded.</p>}
    {dates.map(date => <details className="founder-history__day" key={date}>
      <summary>{new Date(date + 'T12:00:00').toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric' })}</summary>
      <Records data={logs[date]} />
    </details>)}
  </section>
}

export default function FounderHistory() {
  const { state, syncStatus } = useStore()
  const [allowed, setAllowed] = useState(false)
  const profile = loadedFounderProfile(state)
  useEffect(() => {
    let active = true
    setAllowed(false)
    if (state.accountId && supabase) {
      supabase.auth.getUser().then(({ data, error }) => {
        if (active && !error && data?.user?.id === state.accountId) {
          setAllowed(accountCanUseFounderProfiles(data.user, {
            allowedEmails: import.meta.env.VITE_FOUNDER_TEST_EMAILS,
            dev: import.meta.env.DEV,
            search: window.location.search,
          }))
        }
      }).catch(() => {})
    }
    return () => { active = false }
  }, [state.accountId])
  if (!allowed || !profile) return null
  return <details className="founder-history">
    <summary><ClipboardText size={22} aria-hidden="true" /><span>View test profile history<small>{profile.label}</small></span></summary>
    <div className="founder-history__body">
      <p className="eyebrow">Fictional test profile</p>
      <p>Current answers and loaded entries, including any edits you have made. Open a date to see its details. Close this view using the heading above.</p>
      {['saving', 'offline', 'blocked', 'error'].includes(syncStatus.state) && <p role="status">Check the app’s save status before relying on these entries being saved to your account.</p>}
      <section><h3>What this scenario is designed to show</h3><p>{profile.expected}</p></section>
      <section><h3>Saved setup answers</h3><Records data={state.answers} questions /></section>
      <Days title="Period entries" logs={recordedPeriodLogs(state.periodLogs)} />
      <Days title="Daily check-ins" logs={state.dailyLogs} />
    </div>
  </details>
}
