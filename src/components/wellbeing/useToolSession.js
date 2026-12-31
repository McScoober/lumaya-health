import { useEffect, useReducer, useRef } from 'react'
import { recordPilotMetric } from '../../lib/pilotMetrics.js'
import { sessionClock } from '../../lib/quickTools.js'

export default function useToolSession({ id, seconds }) {
  const [clock, dispatch] = useReducer(sessionClock, null)
  const deadline = clock?.deadline
  const complete = clock?.remaining === 0
  const running = deadline != null
  const reported = useRef(false)

  useEffect(() => {
    if (!running) return
    let timeout
    function update() {
      clearTimeout(timeout)
      const now = Date.now()
      dispatch({ type: 'tick', now })
      const left = deadline - now
      if (left > 0) timeout = setTimeout(update, left % 1000 || 1000)
    }
    update()
    document.addEventListener('visibilitychange', update)
    window.addEventListener('pageshow', update)
    return () => {
      clearTimeout(timeout)
      document.removeEventListener('visibilitychange', update)
      window.removeEventListener('pageshow', update)
    }
  }, [deadline, running])

  useEffect(() => {
    if (!complete) {
      reported.current = false
    } else if (!reported.current) {
      reported.current = true
      const metric = id === 'wind-down' ? 'wind_down' : id
      void recordPilotMetric(`tool_${metric}_completed`)
    }
  }, [id, complete])

  const left = clock ? Math.ceil(clock.remaining / 1000) : seconds
  return {
    setup: !clock, running, paused: !!clock && !complete && !running, complete,
    early: clock?.early, remainingMs: clock?.remaining, deadline, left, progress: 1 - left / seconds,
    act: (type, stepSeconds) => dispatch({ type, now: Date.now(), seconds, stepSeconds }),
  }
}
