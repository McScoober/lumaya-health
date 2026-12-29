import test from 'node:test'
import assert from 'node:assert/strict'
import {
  VISIT_TOPICS, suggestedQuestion, toggleVisitDetail, visitDraft, visitLogDetail, visitLogWindows, visitTopicForFocus,
  reviseVisitNote, visitSelection, visitTopicForObservation, withVisitQuestion,
} from './appointmentNote.js'
import { symptomObservations } from './symptomObservations.js'

const today = new Date(2026, 0, 4, 12)
const detail = (topic, daily = {}, periods = {}) => visitLogDetail(topic, daily, periods, today)

test('visit starters need no records and never include example numbers', () => {
  for (const topic of VISIT_TOPICS) {
    assert.equal(detail(topic.id), '')
    assert.doesNotMatch(topic.starter, /\d/)
  }
  assert.equal(VISIT_TOPICS.find(topic => topic.id === 'other').starter, '')
  assert.equal(detail('other', { '2026-01-04': { symptoms: ['Fatigue', 'Cramps'] } }), '')
})

test('cramps count explicit symptom days once, from today back 30 local days inclusive', () => {
  const logs = {
    '2025-12-05': { symptoms: ['Cramps'] },
    '2025-12-06': { symptoms: ['Cramps', 'Cramps'] },
    '2026-01-02': { pain: 9, symptoms: ['Back pain'] },
    '2026-01-03': { checkinCompleted: true, note: 'cramps' },
    '2026-01-04': { symptoms: ['cramps'] },
    '2026-01-05': { symptoms: ['Cramps'] },
  }
  assert.equal(detail('cramps', logs), 'I logged cramps on 2 days in the last 30 days.')
})

test('adding and removing a log detail preserves the question and any personal wording', () => {
  const topic = VISIT_TOPICS.find(item => item.id === 'cramps')
  const fact = detail('cramps', { '2026-01-04': { symptoms: ['Cramps'] } })
  const toggle = draft => toggleVisitDetail(topic, draft, fact)
  const original = visitDraft(topic)
  assert.equal(toggle(original), fact + ' What could help?')
  assert.equal(toggle(toggle(original)), original)
  const personal = 'Can we talk privately?\n\nHere is what I noticed.'
  assert.equal(toggle(toggle(personal)), personal)
  assert.equal(toggle(toggle(personal) + ' More.'), personal + ' More.')
  assert.equal(toggle(toggle('')), '')
})

test('confirmed heavy flow is counted once, respecting corrections and unconfirmed periods', () => {
  const heavy = { period: true, flow: 'Heavy' }
  const daily = { '2026-01-01': heavy, '2026-01-02': heavy, '2026-01-03': heavy, '2026-01-04': heavy }
  const periods = {
    '2025-12-29': { status: 'possible', ...heavy },
    '2025-12-30': { status: 'not_period', ...heavy },
    '2025-12-31': { ...heavy, status: 'continued' },
    '2026-01-01': { period: false },
    '2026-01-02': { period: true, flow: 'light' },
    '2026-01-03': { ...heavy, status: 'confirmed' },
  }
  assert.equal(detail('heavy', daily, periods), 'I logged heavy flow on 3 days in the last 30 days.')
  assert.equal(detail('heavy', { '2026-01-04': { flow: 'heavy', bleeding: { flooding: true } } }), '')
})

test('fatigue and low energy on the same day are a single observation', () => {
  const logs = {
    '2026-01-01': { energy: 2, symptoms: ['Fatigue'] },
    '2026-01-02': { energy: 3, symptoms: ['Cramps'] },
    '2026-01-03': { energy: 0 },
    '2026-01-04': { sleepHours: 'Under 6' },
  }
  assert.equal(detail('tired', logs), 'I logged low energy or fatigue on 1 day in the last 30 days.')
  logs['2026-01-03'] = { energy: 1 }
  logs['2026-01-04'] = { symptoms: ['Fatigue'] }
  assert.equal(detail('tired', logs), 'I logged low energy or fatigue on 3 days in the last 30 days.')
})

test('My Body links retain the concern without mistaking pain for cramps or adding records', () => {
  assert.equal(visitTopicForFocus('fatigue').id, 'tired')
  assert.doesNotMatch(visitTopicForFocus('pain').starter, /cramps|logged/i)
  for (const id of ['impact', 'mood-timing', 'bleeding-fatigue']) {
    assert.ok(visitTopicForFocus(id).starter)
  }
  assert.equal(visitTopicForFocus('unknown'), null)
  assert.equal(visitTopicForFocus(null), null)
})

test('the appointment handoff uses the exact window and selected observation, without dates or other entries', () => {
  const dailyLogs = {
    '2026-01-04': { symptoms: ['Dizziness', 'Fatigue'], note: 'private', pain: 4 },
    '2025-11-03': { symptoms: ['Dizziness'] },
    '2025-05-01': { symptoms: ['Dizziness'] },
  }
  function topicFor(range, name = 'Dizziness') {
    const cards = symptomObservations({ dailyLogs }, range, '2026-01-04')
    return visitTopicForObservation(cards.find(card => card.name === name), range)
  }
  assert.equal(topicFor('30').detail, 'I logged dizziness on 1 day in the last 30 days.')
  assert.equal(topicFor('90').detail, 'I logged dizziness on 2 days in the last 90 days.')
  assert.equal(topicFor('all').detail, 'I logged dizziness on 3 days across my available records.')
  assert.doesNotMatch(JSON.stringify(topicFor('90')), /private|fatigue|pain|202[56]/i)
  const pain = topicFor('90', 'Pain')
  assert.doesNotMatch(JSON.stringify(pain), /cramps/i)
  assert.equal(toggleVisitDetail(pain, visitDraft(pain, pain.detail), pain.detail), visitDraft(pain))
})

test('empty and neutral observations cannot attach a symptom', () => {
  assert.equal(visitTopicForObservation(undefined, '30'), null)
  assert.equal(visitTopicForObservation({ name: 'Check-ins', dates: ['2026-01-04'] }, '90'), null)
  assert.equal(visitTopicForObservation({ name: 'Headache', dates: [] }, 'all'), null)
})

test('the picker opens at the first window with a symptom and skips neutral windows', () => {
  const date = '2026-01-04'
  const dailyLogs = { [date]: { mood: 3 } }
  assert.deepEqual(visitLogWindows({ dailyLogs }, date), [])
  dailyLogs['2025-11-04'] = { symptoms: ['Headache'] }
  dailyLogs['2025-06-01'] = { symptoms: ['Headache'] }
  const windows = visitLogWindows({ dailyLogs }, date)
  assert.deepEqual(windows.map(item => item.value), ['90', 'all'])
  assert.deepEqual(windows.map(item => item.cards[0].dates.length), [1, 2])
})

test('changing a suggested question preserves edits and stays independent of the optional log sentence', () => {
  const topic = visitTopicForObservation({ name: 'Headache', dates: ['2026-01-04'] }, '30')
  const question = 'When should I come back?'
  const changed = withVisitQuestion(topic, visitDraft(topic, topic.detail), question)
  assert.equal(changed, 'I logged headaches on 1 day in the last 30 days. ' + question)
  const without = toggleVisitDetail(topic, changed, topic.detail)
  assert.equal(without, topic.starter + ' ' + question)
  assert.equal(toggleVisitDetail(topic, without, topic.detail), changed)
  const personal = 'My head hurt at school. Could I talk to you alone?'
  assert.equal(suggestedQuestion(topic, personal), undefined)
  assert.equal(withVisitQuestion(topic, personal, question), personal + '\n\n' + question)
  assert.equal(withVisitQuestion(topic, '', question), question)
})

test('one note covers multiple selected symptoms without duplicate wording or invented counts', () => {
  const topics = visitSelection(['Cramps', 'Heavy flow', 'Cramps', 'Low energy or fatigue'])
  assert.equal(visitDraft(topics), 'I’d like to talk about cramps, heavy periods, and feeling tired. What could help?')
  assert.equal(topics.detail, '')
  assert.equal(visitDraft(visitSelection([])), '')
})

test('only chosen symptoms and their own day counts appear in the selected range', () => {
  const cards = [
    { name: 'Dizziness', dates: ['2026-01-01'] },
    { name: 'Pain', dates: ['2026-01-01', '2025-11-03'] },
    { name: 'Headache', dates: ['2026-01-01'] },
  ]
  const topic = visitSelection(['Pain', 'Dizziness', 'Nausea'], cards, '90')
  assert.equal(topic.count, 2)
  assert.equal(topic.detail, 'In the last 90 days, I logged pain on 2 days and dizziness on 1 day. I’d like to talk about nausea.')
  assert.doesNotMatch(topic.detail, /headache|cramps|202[56]/i)
  const plain = visitDraft(topic) + ' I had to sit down.'
  const counted = toggleVisitDetail(topic, plain, topic.detail)
  assert.equal(toggleVisitDetail(topic, counted, topic.detail), plain)
  assert.equal(counted.match(/90 days/g).length, 1)
})

test('adding and dropping a concern retains personal text, a chosen question and the count setting', () => {
  const cards = [{ name: 'Pain', dates: ['2026-01-01'] }, { name: 'Headache', dates: ['2026-01-02'] }]
  const pain = visitSelection(['Pain'], cards, '30')
  const both = visitSelection(['Pain', 'Headache'], cards, '30')
  const mine = ' I missed practice. When should I come back?'
  const added = reviseVisitNote(pain.detail + mine, pain, both, true)
  assert.equal(added, both.detail + mine)
  assert.equal(reviseVisitNote(added, both, pain, false), pain.starter + mine)
  assert.equal(reviseVisitNote(visitDraft(pain), pain, both, false), visitDraft(both))
  const custom = 'Can we talk privately?'
  const personal = reviseVisitNote(custom, visitSelection([]), both, false)
  assert.equal(reviseVisitNote(personal, both, visitSelection([]), false), custom)
})
