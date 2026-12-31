import test from 'node:test'
import assert from 'node:assert/strict'
import {
  FLOWER_X, FLOWER_Y, nearestStep, PATH_STEPS, petalPath, pointOnPath, traceBetween,
} from './petalPath.js'

test('the guide makes a closed lap at even speed across all five petals', () => {
  const distances = petalPath.map(([x, y], i) => {
    const [nextX, nextY] = petalPath[(i + 1) % PATH_STEPS]
    return Math.hypot(nextX - x, nextY - y)
  })
  assert(Math.max(...distances) / Math.min(...distances) < 1.01)
  assert.deepEqual(pointOnPath(1), pointOnPath(0))
  assert.deepEqual(pointOnPath(-.25), pointOnPath(.75))
  for (let i = 0; i < 5; i++) {
    const [x, y] = pointOnPath((i + .5) / 5)
    assert(Math.abs(Math.hypot(x - FLOWER_X, y - FLOWER_Y) - 180) < 1)
  }
})

test('touch follows the same outline as the guide, with space for an imprecise finger', () => {
  petalPath.forEach(([x, y], i) => assert.equal(nearestStep(x, y), i))
  assert.equal(nearestStep(FLOWER_X, 23), PATH_STEPS / 10)
  assert.equal(nearestStep(0, 0), null)
})

test('tracing crosses the seam in either direction without joining separate strokes', () => {
  for (const [start, end] of [[PATH_STEPS - 2, 2], [2, PATH_STEPS - 2]]) {
    const ink = new Set()
    traceBetween(ink, start, end)
    assert.deepEqual(ink, new Set([PATH_STEPS - 2, PATH_STEPS - 1, 0, 1, 2]))
    traceBetween(ink, null, 100)
    assert.equal(ink.size, 6)
    assert(ink.has(100))
  }
})
