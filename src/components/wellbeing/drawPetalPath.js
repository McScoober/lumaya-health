import { PATH_STEPS, petalPath, pointOnPath } from '../../lib/petalPath.js'
import { aura, drawBlossom, oval, ramp, star } from './drawBlossom.js'

const lapSeconds = 15
const startPosition = .136
export const startStep = Math.round(startPosition * PATH_STEPS)
let outline

function stroke(ctx, path, colour, width) {
  ctx.strokeStyle = colour
  ctx.lineWidth = width
  ctx.stroke(path)
}

function pearl(ctx, position, radius, colour, light) {
  const [x, y] = pointOnPath(position)
  const r = radius
  ctx.save()
  ctx.translate(x, y)
  aura(ctx, 0, 3, r * 1.8, r * 1.8, '#482134', .5)
  if (light) aura(ctx, 0, 0, r * 2.6, r * 2.6, '#fffac2', .94)
  const glass = ramp(ctx.createRadialGradient(-.36 * r, -.4 * r, 0, 0, 0, r),
    '#fffefe', '#fff8d9', colour, light ? '#e39759' : '#7e457b', '#ffedcb')
  oval(ctx, 0, 0, r, r, glass)
  ctx.strokeStyle = '#fffce5'
  ctx.lineWidth = 2.8
  ctx.stroke()
  oval(ctx, -.38 * r, -.49 * r, .26 * r, .115 * r, '#ffffffeb', -.62)
  if (light) star(ctx, r * .56, -r * .71, r * .51, .95)
  ctx.restore()
}

function guide(ctx, position) {
  ctx.save()
  for (let j = 0; j < 32; j++) {
    const fraction = j / 32
    const start = position - .082 * (1 - fraction)
    const [x, y] = pointOnPath(start)
    ctx.globalAlpha = .15 + .85 * fraction
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(...pointOnPath(start + .082 / 32))
    ctx.lineWidth = 3.6 + 4 * fraction
    ctx.strokeStyle = '#ffedaf'
    ctx.stroke()
    if (j % 5 === 3) {
      const r = 1.8 + 3 * fraction
      aura(ctx, x, y, r * 3.8, r * 3.8, '#fff7c3', .88)
      oval(ctx, x, y, r, r, '#ffffec')
    }
  }
  ctx.restore()
  aura(ctx, ...pointOnPath(position), 53, 53, '#ffcc69', .73)
  pearl(ctx, position, 17, '#ffdf86', true)
}

function drawStroke(ctx, trace, follow, seconds) {
  if (trace.step === null) return
  const opacity = follow && trace.releasedAt !== null ? 1 - (seconds - trace.releasedAt) / 2.1 : 1
  if (opacity <= 0) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, opacity)
  const path = new Path2D()
  for (let i = 0; i < PATH_STEPS; i++) {
    if (!trace.ink.has(i)) continue
    if (!i || !trace.ink.has(i - 1)) path.moveTo(...petalPath[i])
    path.lineTo(...petalPath[(i + 1) % PATH_STEPS])
  }
  stroke(ctx, path, '#73355e6b', 11)
  stroke(ctx, path, follow ? '#ffbdd5' : '#ffe2ae', 7)
  stroke(ctx, path, '#fffdeb', 2.1)
  const position = trace.step / PATH_STEPS
  if (follow) pearl(ctx, position, 12, '#fd80ad', false)
  if (trace.pointer !== null) {
    const [x, y] = pointOnPath(position)
    aura(ctx, x, y, 47, 47, '#fff6e1', .47)
    star(ctx, x + 15, y - 16, 7, .95)
  }
  ctx.restore()
}

export function drawPetalPath(ctx, seconds, mode, complete, trace) {
  const follow = mode === 'follow'
  const position = mode === 'trace' && trace.step !== null
    ? trace.step / PATH_STEPS
    : (startPosition + seconds / lapSeconds) % 1
  drawBlossom(ctx, seconds, position)
  if (mode === 'notice') return
  if (!outline) {
    outline = new Path2D()
    outline.moveTo(...petalPath[0])
    for (let i = 1; i < PATH_STEPS; i++) outline.lineTo(...petalPath[i])
    outline.closePath()
  }
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  stroke(ctx, outline, '#9f426653', 7)
  stroke(ctx, outline, '#fffcdfd6', 3.2)
  if (complete) {
    stroke(ctx, outline, '#fff6cf', 4.5)
    star(ctx, ...pointOnPath(position), 12, .93)
    return
  }
  if (follow) guide(ctx, position)
  drawStroke(ctx, trace, follow, seconds)
  if (!follow) {
    aura(ctx, ...pointOnPath(position), 42, 42, '#fff5d6', .6)
    pearl(ctx, position, 16, '#ffce88', true)
  }
}
