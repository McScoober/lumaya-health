import { useEffect, useState } from 'react'
import { useStore } from '../state/store.jsx'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { calendarDate, monthStart } from './calendar.js'
import { initialHistoryStart } from './historyWindow.js'

// Older account summaries have starts, but their individual days load on demand.
export default function useCycleRecords(from, to) {
  const { state, loadOlderHistory } = useStore()
  const cutoff = initialHistoryStart()
  const key = state.accountId && from && from < cutoff ? [state.accountId, from, to].join('/') : null
  const [result, setResult] = useState(null)
  const status = !key ? 'ready' : result?.key === key ? result.status : 'loading'
  useEffect(() => {
    if (status !== 'loading') return
    let active = true
    const start = calendarDate(from)
    const after = dateKeyLocal(monthStart(calendarDate(to), 1))
    const before = after < cutoff ? after : cutoff
    const boundary = calendarDate(before)
    const months = (boundary.getFullYear() - start.getFullYear()) * 12 + boundary.getMonth() - start.getMonth()
    loadOlderHistory(before, months).then(page => {
      if (active) setResult({ key, status: page ? 'ready' : 'error' })
    })
    return () => { active = false }
  }, [status, key, from, to, cutoff, loadOlderHistory])
  return { status, retry: () => setResult(null) }
}
