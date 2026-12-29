import { SYMPTOM_CLUSTERS } from '../content/symptomClusters.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { ROUTE_WINDOWS } from '../engine/routeSummary.js'
import { observationRanges, symptomLabel, symptomObservations } from './symptomObservations.js'

export const VISIT_TOPICS = [
  { id: 'cramps', symptom: 'Cramps', label: 'Cramps', starter: 'I’ve been having cramps.', question: 'What could help?' },
  { id: 'heavy', symptom: 'Heavy flow', label: 'Heavy periods', starter: 'My periods feel heavy.', question: 'Can we talk about that?' },
  { id: 'tired', symptom: 'Low energy or fatigue', label: 'Feeling tired', starter: 'I’ve been feeling tired.', question: 'Can we figure out why?' },
  { id: 'other', label: 'More symptoms', starter: '' },
]

export function visitDraft(topic, detail = '') {
  return [detail || topic.starter, topic.question].filter(Boolean).join(' ')
}

// Only replace the opening of an untouched starter. Once someone has edited
// their note, adding and removing the optional sentence preserves their text.
export function toggleVisitDetail(topic, draft, detail) {
  if (!detail) return draft
  if (topic.symptoms && topic.starter) {
    if (draft.includes(detail)) return draft.replace(detail, () => topic.starter)
    if (draft.includes(topic.starter)) return draft.replace(topic.starter, () => detail)
  }
  const question = suggestedQuestion(topic, draft)
  const starter = { ...topic, question }
  if (question && draft === visitDraft(starter)) return visitDraft(starter, detail)
  if (question && draft === visitDraft(starter, detail)) return visitDraft(starter)
  const prefix = detail + '\n\n'
  if (draft.startsWith(prefix)) return draft.slice(prefix.length)
  if (draft.includes(detail)) return draft.replace(detail, '')
  return draft ? prefix + draft : detail
}

// A link from My Body names a topic, not permission to include its records.
// In particular, pain does not necessarily mean cramps.
const focusNotes = {
  pain: 'I’d like to talk about my pain. What could help?',
  impact: 'My symptoms are getting in the way of my day. What could help?',
  'bleeding-fatigue': 'Can we talk about how tired I feel during my period?',
  'mood-timing': 'Can we talk about how my mood changes around my period?',
}

export function visitTopicForFocus(id) {
  if (id === 'fatigue') return VISIT_TOPICS.find(topic => topic.id === 'tired')
  return Object.hasOwn(focusNotes, id) ? { id, starter: focusNotes[id] } : null
}

// Both entry points use the same confirmed days and date window. Only the
// chosen symptom and count travel to the editor, never the individual logs.
export function visitTopicForObservation(card, range) {
  if (!card?.dates.length || card.name === 'Check-ins' || !Object.hasOwn(ROUTE_WINDOWS, range)) return null
  const topic = VISIT_TOPICS.find(item => item.symptom === card.name)
  const label = symptomLabel(card.name)
  const count = card.dates.length
  const days = ROUTE_WINDOWS[range].days
  const span = days ? `in the last ${days} days` : 'across my available records'
  return {
    id: `log-${range}-${card.name}`,
    symptom: card.name, range,
    starter: topic?.starter || `I’d like to talk about ${label}.`,
    question: topic?.question || 'What could help?',
    detail: `I logged ${label} on ${count} ${count === 1 ? 'day' : 'days'} ${span}.`,
  }
}

export function visitLogDetail(id, dailyLogs = {}, periodLogs = {}, now = new Date()) {
  const symptom = VISIT_TOPICS.find(item => item.id === id)?.symptom
  if (!symptom) return ''
  const cards = symptomObservations({ dailyLogs, periodLogs }, '30', dateKeyLocal(now))
  return visitTopicForObservation(cards.find(card => card.name === symptom), '30')?.detail || ''
}

// Start with recent records when possible. Older observations stay available
// even if the person hasn't checked in during the past month.
export function visitLogWindows(logs, today) {
  return observationRanges.map(range => ({
    ...range, cards: symptomObservations(logs, range.value, today).filter(card => card.name !== 'Check-ins'),
  })).filter(range => range.cards.length)
}

export const VISIT_QUESTIONS = [
  'What could help?',
  'What might be causing this?',
  'What should I keep track of?',
  'When should I come back?',
]

export function suggestedQuestion(topic, draft) {
  return [topic.question, ...VISIT_QUESTIONS].find(question =>
    question && (draft === question || draft.endsWith(' ' + question) || draft.endsWith('\n' + question)))
}

// A question someone has rewritten is their own text. Only swap an exact
// suggested ending, otherwise leave the entire draft intact and append.
export function withVisitQuestion(topic, draft, question) {
  const current = suggestedQuestion(topic, draft)
  if (current) return draft.slice(0, -current.length) + question
  return draft.trim() ? draft + '\n\n' + question : question
}

// The picker uses one name per concern across the topic tiles and check-ins.
export const visitSymptoms = [...new Set([
  ...VISIT_TOPICS.map(topic => topic.symptom).filter(Boolean), 'Pain',
  ...SYMPTOM_CLUSTERS.flatMap(group => group.symptoms).filter(name => name !== 'Fatigue'),
])]

const joined = new Intl.ListFormat('en', { style: 'long', type: 'conjunction' })

function mention(names) {
  const topic = names.length === 1 && VISIT_TOPICS.find(item => item.symptom === names[0])
  if (topic) return topic.starter
  if (!names.length) return ''
  const labels = names.map(name => name === 'Heavy flow' ? 'heavy periods' :
    name === 'Low energy or fatigue' ? 'feeling tired' : symptomLabel(name))
  return 'I’d like to talk about ' + joined.format(labels) + '.'
}

// Summarize each symptom independently. A shared date never implies the
// symptoms happened together or that unlogged days were symptom-free.
export function visitSelection(names, cards = [], range = '30') {
  const symptoms = [...new Set(names)].filter(name => visitSymptoms.includes(name))
  const recorded = symptoms.map(name => cards.find(card => card.name === name && card.dates.length)).filter(Boolean)
  const plain = symptoms.filter(name => !recorded.some(card => card.name === name))
  const starter = mention(symptoms)
  const single = symptoms.length === 1 && VISIT_TOPICS.find(topic => topic.symptom === symptoms[0])
  let detail = ''
  if (recorded.length === 1) {
    detail = visitTopicForObservation(recorded[0], range)?.detail || ''
  } else if (recorded.length > 1) {
    const days = ROUTE_WINDOWS[range].days
    const when = days ? `In the last ${days} days` : 'Across my available records'
    const entries = recorded.map(({ name, dates }) =>
      `${symptomLabel(name)} on ${dates.length} ${dates.length === 1 ? 'day' : 'days'}`)
    detail = `${when}, I logged ${joined.format(entries)}.`
  }
  if (detail && plain.length) detail += ' ' + mention(plain)
  return {
    symptoms, starter, detail, count: recorded.length,
    question: single?.question || (symptoms.length ? 'What could help?' : ''),
  }
}

// Only the unedited generated sentence belongs to the picker. If someone
// rewrote it, keep their words intact and add only newly requested concerns.
export function reviseVisitNote(draft, previous, next, includeCounts) {
  const opening = includeCounts && next.detail ? next.detail : next.starter
  if (draft == null || draft === visitDraft(previous) || (previous.detail && draft === visitDraft(previous, previous.detail))) {
    return visitDraft(next, opening)
  }
  for (const sentence of [previous.detail, previous.starter]) {
    if (!sentence || !draft.includes(sentence)) continue
    if (!opening && draft.startsWith(sentence + '\n\n')) return draft.slice(sentence.length + 2)
    return draft.replace(sentence, () => opening)
  }
  const extra = next.symptoms.filter(name => !previous.symptoms.includes(name))
  if (!extra.length) return draft
  const addition = extra.length === next.symptoms.length ? opening : mention(extra)
  return [addition, draft].filter(Boolean).join('\n\n')
}
