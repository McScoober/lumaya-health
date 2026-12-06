import { evaluateRules } from '../rules/evaluate.js'

const DAY_MS = 86400000

function noon(value = new Date()) {
  const date = new Date(value)
  date.setHours(12, 0, 0, 0)
  return date
}

function addDays(value, amount) {
  return new Date(noon(value).getTime() + amount * DAY_MS)
}

function dateKey(value) {
  const date = noon(value)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function ageBirthYear(age, today) {
  return noon(today).getFullYear() - Math.floor(age)
}

function periodHistory(today, startsAgo, lengths = 5, flow = 'medium') {
  const logs = {}
  startsAgo.forEach((daysAgo, cycleIndex) => {
    const length = Array.isArray(lengths) ? lengths[cycleIndex] : lengths
    for (let day = 0; day < length; day += 1) {
      const key = dateKey(addDays(today, -daysAgo + day))
      logs[key] = {
        period: true,
        periodStart: day === 0,
        periodPromptAnswered: true,
        flow: typeof flow === 'function' ? flow(day, cycleIndex) : flow,
        source: 'founder-test-profile',
        status: 'confirmed',
      }
    }
  })
  return logs
}

function baseAnswers(age, today, startsAgo = [89, 61, 33, 5]) {
  const starts = startsAgo.map((daysAgo) => dateKey(addDays(today, -daysAgo)))
  return {
    age: age >= 18 ? '18+' : String(Math.floor(age)),
    started: 'Yes',
    lastStart: starts.at(-1),
    prevStart: starts.at(-2),
    lastEnd: dateKey(addDays(today, -startsAgo.at(-1) + 4)),
    flow: 'Moderate',
    changes: '3',
    clots: 'Small clots',
    painWorst: 2,
    missedDays: '0',
    relievers: 'Yes, completely',
    painTrend: 'Same',
    bathroomPain: 'No',
    nausea: 'No',
    acne: 'Mild',
    signs: [],
    lifestyle: 'Neither',
    birthControl: 'No',
  }
}

function dailyLog(overrides = {}) {
  return {
    checkinCompleted: true,
    mood: 'Okay',
    vibe: 3,
    vibeLabel: 'okay',
    symptoms: [],
    impact: [],
    ...overrides,
  }
}

function addHeavyBleedingLogs(dailyLogs, periodLogs, { pain = 4, fatigue = true, dizziness = false, missed = false } = {}) {
  Object.entries(periodLogs).forEach(([key, period]) => {
    const startOrEarly = period.periodStart || period.flow === 'heavy'
    dailyLogs[key] = dailyLog({
      pain: startOrEarly ? pain : Math.max(1, pain - 2),
      energy: startOrEarly && fatigue ? 2 : 3,
      symptoms: [startOrEarly && fatigue ? 'Fatigue' : null, startOrEarly && dizziness ? 'Dizziness' : null].filter(Boolean),
      impact: startOrEarly && missed ? ['school'] : [],
      bleedingExperience: startOrEarly ? 'Leaked through clothes or bedding' : undefined,
      bleeding: {
        flooding: startOrEarly,
        clots: startOrEarly ? 'Large' : 'Small',
        productFullness: { light: 0, moderate: startOrEarly ? 0 : 2, full: startOrEarly ? 4 : 1 },
      },
    })
  })
}

function addPainLogs(dailyLogs, today, startsAgo, { pain = 8, impact = ['school'], symptoms = ['Cramps'] } = {}) {
  startsAgo.forEach((daysAgo) => {
    ;[-2, 0, 1, 2, 5].forEach((offset) => {
      const key = dateKey(addDays(today, -daysAgo + offset))
      dailyLogs[key] = dailyLog({ pain: offset <= 2 ? pain : 2, symptoms: offset <= 2 ? symptoms : [], impact: offset <= 1 ? impact : [] })
    })
  })
}

function addMoodTiming(dailyLogs, today, startsAgo, matchedCycles = startsAgo.length, withPain = false) {
  startsAgo.forEach((daysAgo, index) => {
    const matched = index >= startsAgo.length - matchedCycles
    ;[-9, -6].forEach((offset) => {
      const key = dateKey(addDays(today, -daysAgo + offset))
      dailyLogs[key] = dailyLog({
        pain: withPain ? 6 : 1,
        symptoms: withPain ? ['Cramps', 'Mood changes'] : ['Mood changes'],
        impact: withPain ? ['plans'] : [],
        moodItems: matched
          ? { irritable: 4, tearful: 4, hopeless: 3, rejection: 4 }
          : { irritable: 2, tearful: 1, hopeless: 1, rejection: 2 },
        functionalImpact: matched ? 'some' : 'none',
      })
    })
    const afterKey = dateKey(addDays(today, -daysAgo + 2))
    dailyLogs[afterKey] = dailyLog({
      pain: withPain ? 5 : 1,
      symptoms: withPain ? ['Cramps'] : [],
      moodItems: { irritable: 1, tearful: 1, hopeless: 1, rejection: 1 },
      functionalImpact: 'none',
    })
  })
}

function baseScenario({ id, name, age, today, startsAgo = [89, 61, 33, 5], lengths = 5 }) {
  const periodLogs = periodHistory(today, startsAgo, lengths)
  return {
    id,
    identity: {
      name,
      ageBand: age >= 18 ? '18+' : String(Math.floor(age)),
      birthMonth: 1,
      birthYear: ageBirthYear(age, today),
      isMinor: age < 18,
      privacyAckAt: noon(today).toISOString(),
    },
    profile: {
      founderTestProfileId: id,
      trackingModules: {
        core: true, symptoms: true, sleep: true, skinHair: true, food: false,
        movement: true, painRelief: true, bleedingDetail: true, moodPms: true, labs: false,
      },
    },
    answers: baseAnswers(age, today, startsAgo),
    dailyLogs: {},
    periodLogs,
  }
}

const builders = {
  priya(today) {
    const startsAgo = [94, 64, 34, 4]
    const scenario = baseScenario({ id: 'priya', name: 'Priya Test', age: 16, today, startsAgo, lengths: [8, 9, 8, 9] })
    scenario.periodLogs = periodHistory(today, startsAgo, [8, 9, 8, 9], (day) => day < 3 ? 'heavy' : 'medium')
    addHeavyBleedingLogs(scenario.dailyLogs, scenario.periodLogs, { pain: 5, fatigue: true, dizziness: true, missed: true })
    Object.assign(scenario.answers, { flow: 'Very heavy', changes: 'More than once/hour', clots: 'Large clots', painWorst: 5, missedDays: '2' })
    return scenario
  },
  maya(today) {
    const startsAgo = [93, 63, 33, 3]
    const scenario = baseScenario({ id: 'maya', name: 'Maya Test', age: 17, today, startsAgo, lengths: 7 })
    scenario.periodLogs = periodHistory(today, startsAgo, 7, (day) => day < 2 ? 'heavy' : 'medium')
    addHeavyBleedingLogs(scenario.dailyLogs, scenario.periodLogs, { pain: 9, fatigue: true, missed: true })
    addPainLogs(scenario.dailyLogs, today, startsAgo, { pain: 9, impact: ['school', 'plans'] })
    Object.assign(scenario.answers, { flow: 'Heavy', changes: 'More than 6', clots: 'Small clots', painWorst: 9, painBetween: 6, missedDays: '3', relievers: 'Not really', painTrend: 'Same' })
    return scenario
  },
  jess(today) {
    const startsAgo = [231, 166, 106, 51]
    const scenario = baseScenario({ id: 'jess', name: 'Jess Test', age: 15, today, startsAgo })
    Object.assign(scenario.answers, { lastStart: dateKey(addDays(today, -51)), prevStart: dateKey(addDays(today, -106)), acne: 'Severe', signs: ['Hair growth'] })
    ;[82, 70, 58, 46, 34, 22, 10, 2].forEach((daysAgo) => { scenario.dailyLogs[dateKey(addDays(today, -daysAgo))] = dailyLog({ symptoms: ['Skin breakout'], energy: 3 }) })
    return scenario
  },
  chloe(today) {
    const startsAgo = [189, 161, 133, 105]
    const scenario = baseScenario({ id: 'chloe', name: 'Chloe Test', age: 19, today, startsAgo })
    Object.assign(scenario.answers, { lastStart: dateKey(addDays(today, -105)), prevStart: dateKey(addDays(today, -133)), lifestyle: 'Limit eating or count calories', signs: [], acne: 'None' })
    ;[86, 74, 62, 45, 25, 10, 3].forEach((daysAgo) => { scenario.dailyLogs[dateKey(addDays(today, -daysAgo))] = dailyLog({ energy: 2, symptoms: ['Fatigue'], fuel: { meals: 'few' }, impact: ['activity'] }) })
    return scenario
  },
  amara(today) {
    const scenario = baseScenario({ id: 'amara', name: 'Amara Test', age: 16, today, startsAgo: [], lengths: 0 })
    scenario.periodLogs = {}
    Object.assign(scenario.answers, { started: 'Not yet', lastStart: undefined, prevStart: undefined, lastEnd: undefined, flow: undefined, changes: undefined, clots: undefined })
    ;[32, 26, 20, 14, 7, 3, 1].forEach((daysAgo) => { scenario.dailyLogs[dateKey(addDays(today, -daysAgo))] = dailyLog({ pain: 3, symptoms: ['Cramps', 'Mood changes'], energy: 3 }) })
    return scenario
  },
  aaliyah(today) {
    const startsAgo = [89, 61, 33, 5]
    const scenario = baseScenario({ id: 'aaliyah', name: 'Aaliyah Test', age: 16, today, startsAgo })
    addMoodTiming(scenario.dailyLogs, today, startsAgo.slice(-3), 3)
    return scenario
  },
  dana(today) {
    const startsAgo = [89, 61, 33, 5]
    const scenario = baseScenario({ id: 'dana', name: 'Dana Test', age: 18, today, startsAgo })
    addPainLogs(scenario.dailyLogs, today, startsAgo, { pain: 7, impact: ['plans'] })
    addMoodTiming(scenario.dailyLogs, today, startsAgo.slice(-3), 3, true)
    Object.assign(scenario.answers, { painWorst: 7, painBetween: 4, missedDays: '3', relievers: 'Somewhat' })
    return scenario
  },
  hana(today) {
    const startsAgo = [225, 155, 90, 25]
    const scenario = baseScenario({ id: 'hana', name: 'Hana Test', age: 17, today, startsAgo, lengths: [10, 10, 10, 10] })
    scenario.periodLogs = periodHistory(today, startsAgo, 10, (day) => day < 3 ? 'heavy' : 'medium')
    addHeavyBleedingLogs(scenario.dailyLogs, scenario.periodLogs, { pain: 5, fatigue: true, missed: true })
    addMoodTiming(scenario.dailyLogs, today, startsAgo.slice(-3), 1)
    Object.assign(scenario.answers, { lastStart: dateKey(addDays(today, -25)), prevStart: dateKey(addDays(today, -90)), flow: 'Very heavy', changes: 'More than 6', clots: 'Large clots', acne: 'Severe', signs: ['Hair growth'] })
    return scenario
  },
  emma(today) {
    const startsAgo = [105, 57, 22]
    const scenario = baseScenario({ id: 'emma', name: 'Emma Test', age: 13, today, startsAgo })
    Object.assign(scenario.answers, { lastStart: dateKey(addDays(today, -22)), prevStart: dateKey(addDays(today, -57)), flow: 'Moderate', changes: '3', clots: 'Small clots' })
    const heavyKey = dateKey(addDays(today, -57))
    scenario.dailyLogs[heavyKey] = dailyLog({ bleeding: { flooding: false, clots: 'Large' }, symptoms: ['Fatigue'] })
    return scenario
  },
  lily(today) {
    const startsAgo = [89, 61, 33, 5]
    const scenario = baseScenario({ id: 'lily', name: 'Lily Test', age: 15, today, startsAgo })
    const oldPeriod = Object.entries(scenario.periodLogs).filter(([key]) => key >= dateKey(addDays(today, -89)) && key <= dateKey(addDays(today, -84)))
    oldPeriod.forEach(([key]) => { scenario.dailyLogs[key] = dailyLog({ bleeding: { flooding: true, clots: 'Large' }, symptoms: ['Fatigue'] }) })
    return scenario
  },
  zoe(today) {
    const startsAgo = [61, 33, 5]
    const scenario = baseScenario({ id: 'zoe', name: 'Zoe Test', age: 16, today, startsAgo })
    addMoodTiming(scenario.dailyLogs, today, startsAgo, 1)
    return scenario
  },
  sofia(today) {
    const startsAgo = [89, 61, 33, 5]
    const scenario = baseScenario({ id: 'sofia', name: 'Sofia Test', age: 15, today, startsAgo })
    startsAgo.forEach((daysAgo) => {
      scenario.dailyLogs[dateKey(addDays(today, -daysAgo))] = dailyLog({ pain: 2, symptoms: ['Cramps'], medicineTaken: true, medicineRelief: 'full' })
      scenario.dailyLogs[dateKey(addDays(today, -daysAgo + 12))] = dailyLog({ pain: 0, energy: 4, symptoms: [] })
    })
    return scenario
  },
}

export const FOUNDER_TEST_PROFILES = Object.freeze([
  { id: 'priya', group: 'Core positives', label: 'Priya, 16 · Very heavy bleeding', expected: 'Very heavy bleeding plus repeated fatigue and dizziness observations.' },
  { id: 'maya', group: 'Core positives', label: 'Maya, 17 · Pain + heavy bleeding', expected: 'Pain pattern and heavy bleeding shown together, without a disease score.' },
  { id: 'jess', group: 'Core positives', label: 'Jess, 15 · Long cycles + skin/hair changes', expected: 'Long cycles and skin/hair changes shown descriptively.' },
  { id: 'chloe', group: 'Core positives', label: 'Chloe, 19 · Periods paused', expected: 'Periods have paused, with restricted-eating context preserved in the logs.' },
  { id: 'amara', group: 'Core positives', label: 'Amara, 16 · No period yet', expected: 'No period yet signal.' },
  { id: 'aaliyah', group: 'Core positives', label: 'Aaliyah, 16 · Repeated mood timing', expected: 'Mood changes repeated before logged periods and eased afterward.' },
  { id: 'dana', group: 'Comorbidity', label: 'Dana, 18 · Mood timing + pain', expected: 'Repeated mood timing and pain pattern shown together.' },
  { id: 'hana', group: 'Comorbidity', label: 'Hana, 17 · Long cycles + skin/hair + heavy bleeding', expected: 'Long cycles, skin/hair changes, and very heavy bleeding; no condition ranking.' },
  { id: 'emma', group: 'Negative controls', label: 'Emma, 13 · Early irregularity', expected: 'No current care flag.' },
  { id: 'lily', group: 'Negative controls', label: 'Lily, 15 · One heavy period', expected: 'No current heavy-bleeding flag.' },
  { id: 'zoe', group: 'Negative controls', label: 'Zoe, 16 · One low-mood cycle', expected: 'Mood timing remains an observation, not worth-discussing output.' },
  { id: 'sofia', group: 'Negative controls', label: 'Sofia, 15 · Typical cycle', expected: 'No care flags or repeated mood timing.' },
])

export function buildFounderTestProfile(id, today = new Date()) {
  const builder = builders[id]
  if (!builder) throw new Error(`Unknown founder test profile: ${id}`)
  const scenario = builder(noon(today))
  // A scenario describes recorded history, never future observations.
  const cutoff = dateKey(today)
  for (const group of ['dailyLogs', 'periodLogs']) {
    scenario[group] = Object.fromEntries(Object.entries(scenario[group]).filter(([date]) => date <= cutoff))
  }
  for (const key of ['lastStart', 'prevStart', 'lastEnd']) {
    if (scenario.answers[key] > cutoff) delete scenario.answers[key]
  }
  return {
    ...scenario,
    onboarded: true,
    step: 'complete',
    notifyPrefs: { periodCheckin: false, phaseTips: false, reminderTime: '20:30' },
    result: evaluateRules({ answers: scenario.answers, dailyLogs: scenario.dailyLogs, periodLogs: scenario.periodLogs, today: noon(today) }),
  }
}

export function founderTestProfileDefinition(id) {
  return FOUNDER_TEST_PROFILES.find((profile) => profile.id === id) || null
}
