import test from 'node:test'
import assert from 'node:assert/strict'
import { HEALTH_811, OHIP_NOTE, ONTARIO_CARE_OPTIONS } from './route/care.js'

test('care guides link to official Ontario resources without passing user data', () => {
  for (const entry of [HEALTH_811, OHIP_NOTE, ...ONTARIO_CARE_OPTIONS]) {
    const url = new URL(entry.sourceUrl)
    assert.ok(['https://www.ontario.ca', 'https://health811.ontario.ca'].includes(url.origin), entry.title)
    assert.equal(url.search, '', entry.title)
    assert.equal(url.hash, '', entry.title)
  }
})

test('every related guide opens a complete sheet or points to the service finder', () => {
  const byId = new Map(ONTARIO_CARE_OPTIONS.map(item => [item.id, item]))
  assert.equal(byId.size, ONTARIO_CARE_OPTIONS.length)
  assert.ok(byId.has('walk-in'))
  const sheets = new Set([OHIP_NOTE])
  for (const item of ONTARIO_CARE_OPTIONS) {
    assert.ok(item.sourceLabel && item.text, item.id)
    if (item.related === 'services') continue
    const target = byId.get(item.related)
    assert.ok(target?.guideLabel, item.id)
    assert.notEqual(target, item)
    sheets.add(target)
  }
  for (const sheet of sheets) {
    assert.ok(sheet.facts.length && sheet.question && sheet.sourceLabel, sheet.title)
    for (const [heading, text] of sheet.facts) assert.ok(heading && text, sheet.title)
  }
})
