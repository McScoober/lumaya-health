export const careSignalReviewNow = new Date(2026, 9, 18, 12)

function dateKeyLocal(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(date, amount) {
  const next = new Date(date)
  next.setDate(next.getDate() + amount)
  return next
}

function diffDays(later, earlier) {
  const left = new Date(later)
  const right = new Date(earlier)
  left.setHours(12, 0, 0, 0)
  right.setHours(12, 0, 0, 0)
  return Math.round((left - right) / 86400000)
}

function shiftDateKey(dateKey, dayOffset) {
  return dateKeyLocal(addDays(new Date(`${dateKey}T12:00:00`), dayOffset))
}

function shiftRecords(records, dayOffset) {
  return Object.fromEntries(
    Object.entries(records).map(([date, value]) => [shiftDateKey(date, dayOffset), value]),
  )
}

const periodStarts = ['2026-07-15', '2026-08-15', '2026-09-15', '2026-10-15']

export const careSignalReviewPeriodLogs = Object.fromEntries(
  periodStarts.map((date) => [date, { period: true, periodStart: true, status: 'confirmed', source: 'qa-fixture' }]),
)

export const careSignalReviewDailyLogs = Object.fromEntries(
  Array.from({ length: 10 }, (_, offset) => {
    const date = dateKeyLocal(addDays(careSignalReviewNow, -offset))
    const repeatedDay = offset < 4
    return [date, {
      checkinCompleted: true,
      vibe: repeatedDay ? 2 : 3,
      energy: repeatedDay ? 2 : 3,
      pain: repeatedDay ? 8 : 1,
      symptoms: repeatedDay ? ['Fatigue', ...(offset === 0 ? ['Dizziness'] : [])] : [],
      impact: repeatedDay ? ['school'] : [],
      ...(offset < 3 ? {
        bleeding: {
          flooding: offset === 0,
          clots: offset === 0 ? 'Large' : 'Small',
          productFullness: { light: 0, moderate: 0, full: 1 },
        },
        bleedingDuration: offset === 0 ? 'More than 7 days' : '4-7 days',
      } : {}),
    }]
  }),
)

export const careSignalReviewAnswers = {
  age: '16',
  started: 'Yes',
  lastStart: '2026-10-15',
  prevStart: '2026-09-15',
  flow: 'Very heavy',
  changes: 'More than once/hour',
  clots: 'Large clots',
  painWorst: 9,
  painBetween: 6,
  missedDays: '3',
  bathroomPain: 'Yes, often',
  nausea: 'Yes, regularly',
  relievers: 'Not really',
  painTrend: 'Worse',
  acne: 'Moderate',
  signs: ['Hair growth'],
}

export function buildCareSignalReviewScenario(today = careSignalReviewNow) {
  const dayOffset = diffDays(today, careSignalReviewNow)
  return {
    answers: {
      ...careSignalReviewAnswers,
      lastStart: shiftDateKey(careSignalReviewAnswers.lastStart, dayOffset),
      prevStart: shiftDateKey(careSignalReviewAnswers.prevStart, dayOffset),
    },
    dailyLogs: shiftRecords(careSignalReviewDailyLogs, dayOffset),
    periodLogs: shiftRecords(careSignalReviewPeriodLogs, dayOffset),
  }
}
