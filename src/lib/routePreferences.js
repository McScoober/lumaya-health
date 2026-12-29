export const LEGACY_ROUTE_PREFERENCES_KEY = 'maisie.routePreferences.v1'

export function exportName(identity, mode) {
  const first = identity?.name?.trim().split(/\s+/)[0] || ''
  if (mode === 'initials') return Array.from(first)[0]?.toUpperCase() || ''
  return mode === 'first' ? first : ''
}

// Excluding a section must also hide its entries in the symptom breakdown.
export function exportSymptoms(clusters, sections) {
  if (sections.symptoms !== true) return []
  const sectionByCluster = { 'mood-energy': 'mood', 'pain-cramps': 'pain', 'period-bleeding': 'bleeding' }
  return clusters.flatMap(cluster => {
    const section = sectionByCluster[cluster.id]
    if (section && sections[section] !== true) return []
    // Older entries used Backache, which is grouped under Other.
    if (sections.pain === true || cluster.id !== 'tummy-other') return [cluster]
    const symptoms = cluster.symptoms.filter(item => item.name !== 'Backache')
    return symptoms.length ? [{ ...cluster, symptoms }] : []
  })
}

export function enabledExportSections(sections = {}) {
  return Object.fromEntries(Object.keys(DEFAULTS.exportSections)
    .filter(key => sections[key] === true).map(key => [key, true]))
}

const DEFAULTS = Object.freeze({
  checklist: {},
  selectedQuestions: [],
  selectedObservations: [],
  supportChoice: null,
  visitNotes: {
    room: '',
    plan: '',
    tests: '',
    followUpDate: '',
    remainingQuestions: '',
  },
  personalNote: '',
  nameMode: 'first',
  exportSections: {
    overview: true,
    cycles: true,
    bleeding: true,
    pain: true,
    impact: true,
    mood: true,
    symptoms: true,
  },
  privacyWarningSeen: false,
  lastExportedAt: null,
})

export function readRoutePreferences(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(LEGACY_ROUTE_PREFERENCES_KEY) || '{}')
    return {
      ...DEFAULTS,
      ...saved,
      checklist: { ...DEFAULTS.checklist, ...(saved.checklist || {}) },
      exportSections: { ...DEFAULTS.exportSections, ...(saved.exportSections || {}) },
    }
  } catch {
    return { ...DEFAULTS, exportSections: { ...DEFAULTS.exportSections } }
  }
}

export function hasLegacyRoutePreferences(storage = globalThis.localStorage) {
  return Boolean(storage?.getItem(LEGACY_ROUTE_PREFERENCES_KEY))
}

export function saveRoutePreferences(value, storage = globalThis.localStorage) {
  storage?.setItem(LEGACY_ROUTE_PREFERENCES_KEY, JSON.stringify(value))
  return value
}

export function clearLegacyRoutePreferences(storage = globalThis.localStorage) {
  storage?.removeItem(LEGACY_ROUTE_PREFERENCES_KEY)
}

export { DEFAULTS as DEFAULT_ROUTE_PREFERENCES }
