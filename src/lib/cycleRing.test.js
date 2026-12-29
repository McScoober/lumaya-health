import test from 'node:test'
import assert from 'node:assert/strict'
import { cycleRingLayout } from './cycleRing.js'

const count = { bands: [], day: 5, length: null, fraction: null, phase: null, reason: 'history' }

test('a logged period has a single position on the period arc even with only one start', () => {
  const logged = day => cycleRingLayout({ ...count, day, recordedToday: true })
  const layout = logged(5)
  assert.equal(layout.current, 'menstrual')
  assert.equal(layout.marker.kind, 'logged')
  assert.ok(logged(4).marker.angle < layout.marker.angle)
  assert.ok(logged(8).marker.angle < layout.sections[0].size * 3.6)
  assert.equal(cycleRingLayout({ ...count, day: null }).marker, null)
})

test('open markers follow counted days without assigning a phase or wrapping the count', () => {
  for (const reason of ['schedule', 'variable', 'history']) {
    const { current, marker } = cycleRingLayout({ ...count, reason })
    assert.equal(current, null)
    assert.equal(marker.kind, 'count')
    assert.ok(marker.angle > 0 && marker.angle < cycleRingLayout({ ...count, day: 6, reason }).marker.angle)
    const later = cycleRingLayout({ ...count, day: marker.scale + 1, reason })
    assert.equal(later.marker.pastScale, true)
    assert.equal(later.marker.angle, cycleRingLayout({ ...count, day: marker.scale }).marker.angle)
  }
  assert.ok(cycleRingLayout({ ...count, day: 24, reason: 'past-length' }).marker.pastScale)
})

test('a personal fraction is used with and without phase estimates', () => {
  const position = { ...count, day: 17, length: 30, fraction: 16.5 / 30 }
  const early = cycleRingLayout(position)
  assert.equal(early.marker.kind, 'count')
  assert.equal(early.marker.angle, position.fraction * 360)
  const bands = [
    { phase: 'menstrual', firstDay: 1, days: 5 },
    { phase: 'follicular', firstDay: 6, days: 10 },
    { phase: 'ovulation', firstDay: 16, days: 3 },
    { phase: 'luteal', firstDay: 19, days: 12 },
  ]
  const full = cycleRingLayout({ ...position, phase: 'ovulation', bands })
  assert.equal(full.marker.kind, 'estimate')
  assert.equal(full.marker.angle, position.fraction * 360)
  assert.equal(full.current, 'ovulation')
})
