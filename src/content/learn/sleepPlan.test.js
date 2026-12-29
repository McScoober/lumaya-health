import test from 'node:test'
import assert from 'node:assert/strict'
import { clockValue, planNight, timeInBed } from './sleepPlan.js'

const evening = new Date(2026, 11, 23, 20, 0)
const plan = { wake: '07:00', duration: 540, lead: 30 }

test('works back from the next wake-up, including a change of calendar day', () => {
  const night = planNight(plan, evening)
  assert.equal(clockValue(night.bed), '22:00')
  assert.equal(clockValue(night.windDown), '21:30')
  assert.equal(night.remaining, 660)
  const late = planNight({ ...plan, wake: '08:15', duration: 480, lead: 45 }, evening)
  assert.equal(clockValue(late.bed), '00:15')
  assert.equal(clockValue(late.windDown), '23:30')
  assert.equal(late.bed.getDate(), 24)
  assert.equal(late.windDown.getDate(), 23)
})

test('late nights use the next wake-up and hours left, even after midnight', () => {
  const night = planNight(plan, new Date(2026, 11, 24, 0, 25))
  assert.equal(night.remaining, 395)
  assert.equal(night.bed.getDate(), 23)
  assert.equal(planNight(plan, new Date(2026, 11, 24, 7, 0)).remaining, 1440)
})

test('custom bedtimes round-trip across midnight, noon and partial hours', () => {
  for (const [bed, wake, minutes] of [
    ['22:00', '07:00', 540], ['11:30', '13:00', 90], ['23:45', '00:15', 30],
    ['00:00', '07:30', 450], ['22:25', '07:40', 555],
  ]) {
    const duration = timeInBed(bed, wake, evening)
    assert.equal(duration, minutes)
    assert.equal(clockValue(planNight({ ...plan, wake, duration }, evening).bed), bed)
  }
})

test('empty or invalid fields never produce a made-up time', () => {
  assert.equal(planNight({ ...plan, wake: '' }), null)
  assert.equal(planNight({ ...plan, wake: '25:06' }), null)
  assert.equal(timeInBed('20:00', '20:00'), null)
  assert.equal(timeInBed('', '06:00'), null)
  assert.equal(timeInBed('21:00', ''), null)
})

test('bedtime uses elapsed time when the local clock changes overnight', () => {
  for (const month of [2, 9]) {
    const now = month === 2 ? new Date(2026, 2, 7, 20) : new Date(2026, 9, 31, 20)
    const end = new Date(2026, month, now.getDate() + 1, 7)
    const { bed } = planNight(plan, now)
    assert.equal(end - bed, 9 * 60 * 60 * 1000)
    assert.equal(timeInBed(clockValue(bed), plan.wake, now), 540)
    if (end.getTimezoneOffset() < now.getTimezoneOffset()) {
      assert.equal(planNight({ ...plan, wake: '02:30' }, now), null)
      assert.equal(timeInBed('02:30', '07:00', now), null)
    }
  }
})
