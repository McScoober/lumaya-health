const MINUTE_MS = 60_000

function localTime(time, day) {
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return null
  const [hour, min] = time.split(':').map(Number)
  const date = new Date(day)
  date.setHours(hour, min, 0, 0)
  return date
}

function nextWake(wake, now) {
  const day = new Date(now)
  const today = localTime(wake, day)
  if (!today || today > now) return today
  day.setDate(day.getDate() + 1)
  return localTime(wake, day)
}

export function clockValue(date) {
  return [date.getHours(), date.getMinutes()].map(n => String(n).padStart(2, '0')).join(':')
}

// Use local calendar dates for wake-up and elapsed minutes for the plan.
// The time available can change by an hour when the clocks change.
export function planNight({ wake, duration, lead }, now = new Date()) {
  const end = nextWake(wake, now)
  // A skipped hour in spring must not silently move the selected wake-up.
  if (!end || clockValue(end) !== wake || !duration) return null
  const bed = new Date(end.getTime() - duration * MINUTE_MS)
  const windDown = new Date(bed.getTime() - lead * MINUTE_MS)
  const remaining = Math.ceil((end - now) / MINUTE_MS)
  return { bed, windDown, remaining }
}

export function timeInBed(bed, wake, now = new Date()) {
  const end = nextWake(wake, now)
  if (!end || clockValue(end) !== wake || bed === wake) return null
  const day = new Date(end)
  if (bed > wake) day.setDate(day.getDate() - 1)
  const start = localTime(bed, day)
  if (!start || clockValue(start) !== bed) return null
  return start < end ? (end - start) / MINUTE_MS : null
}
