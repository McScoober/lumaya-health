import assert from 'node:assert/strict'
import test from 'node:test'
import { QUICK_GUIDES } from './quickGuides.js'
import { exampleStarts, GUIDE_SHEETS, VISUAL_GUIDES } from './visualGuides.js'

test('all Quick answers topics have a visual with a source and matching controls', () => {
  assert.deepEqual(Object.keys(VISUAL_GUIDES), QUICK_GUIDES.map(guide => guide.id))
  const guides = Object.values(VISUAL_GUIDES)
  assert.equal(new Set(guides.map(guide => guide.shortcut)).size, guides.length)
  for (const guide of guides) {
    assert.ok(guide.shortcut && guide.title && guide.hint && guide.source.label)
    assert.equal(new URL(guide.source.url).protocol, 'https:')
    if (guide.captions) assert.equal(guide.options.length, guide.captions.length)
  }
})

test('saved skin activities and breakout care open different guides', () => {
  for (const [id, visual] of Object.entries(VISUAL_GUIDES)) {
    assert.equal(GUIDE_SHEETS[id], visual)
  }
  const care = GUIDE_SHEETS['breakout-care']
  assert.equal(care.topic, 'skin')
  assert.notEqual(care.shortcut, GUIDE_SHEETS.skin.shortcut)
  assert.ok(care.tips.length > 0)
  assert.equal(new URL(care.source.url).protocol, 'https:')
})

test('cycle examples count between starts, rolling over calendar months', () => {
  const starts = days => exampleStarts(days).map(date => date.month + ' ' + date.day)
  assert.deepEqual(starts(28), ['May 2', 'May 30', 'Jun 27'])
  assert.deepEqual(starts(30), ['May 2', 'Jun 1', 'Jul 1'])
  assert.deepEqual(starts(32), ['May 2', 'Jun 3', 'Jul 5'])
})
