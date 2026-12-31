import {
  PETAL_X, PETAL_Y, PETAL_CONTROL_X, PETAL_CONTROL_Y, FLOWER_X, FLOWER_Y,
} from '../../lib/petalPath.js'

const { PI, sin, cos } = Math
const turn = 2 * PI
const palettes = [
  ['#ffc59d', '#fa5775', '#bd235b', '#90224f'],
  ['#ffcfce', '#e982a3', '#ae386f', '#671a51'],
  ['#e3dcff', '#b18cdc', '#8a5abb', '#672869'],
  ['#eeaecf', '#b066a3', '#823975', '#451a4d'],
  ['#ffe1bd', '#ff9c9f', '#c85775', '#9b2352'],
]

export function ramp(gradient, ...colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function linear(ctx, x, y, endX, endY, ...colors) {
  return ramp(ctx.createLinearGradient(x, y, endX, endY), ...colors)
}

export function oval(ctx, x, y, radiusX, radiusY, color, rotation = 0) {
  ctx.beginPath()
  ctx.ellipse(x, y, radiusX, radiusY, rotation, 0, turn)
  ctx.fillStyle = color
  ctx.fill()
}

export function aura(ctx, x, y, radiusX, radiusY, color, opacity = 1, rotation = 0) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)
  ctx.scale(radiusX, radiusY)
  ctx.globalAlpha *= opacity
  const halo = ramp(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), color, color + '8a', color + '00')
  oval(ctx, 0, 0, 1, 1, halo)
  ctx.restore()
}

export function star(ctx, x, y, radius, opacity) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(radius * 0.75, radius)
  ctx.globalAlpha *= opacity
  aura(ctx, 0, 0, 4, 3, '#ffda8a', 0.58)
  ctx.beginPath()
  ctx.moveTo(0, -1)
  for (let i = 0; i < 4; i++) {
    ctx.bezierCurveTo(0.06, -0.19, 0.15, -0.05, 1, 0)
    ctx.rotate(PI / 2)
  }
  ctx.fillStyle = '#fffcef'
  ctx.fill()
  ctx.restore()
}

function drawBackdrop(ctx, seconds) {
  ctx.fillStyle = linear(ctx, 0, 0, 630, 486, '#8b577e', '#d18b97', '#ffcfad', '#d59ab6', '#916692')
  ctx.fillRect(0, 0, 720, 432)
  aura(ctx, 495 + 25 * cos(seconds * 0.45), 38, 367, 261, '#fff1ca', 0.9)
  aura(ctx, 22, 399, 387, 254, '#8b669d', 0.83)
  aura(ctx, 156, 124, 269, 229, '#ffc5b3', 0.81)
  aura(ctx, 362, 222, 268, 215, '#fff1c6', 0.79)
  for (let i = 0; i < 87; i++) {
    const x = 360 + sin(i * 5.67) * 343 + 7 * cos(i + seconds * 0.32)
    const y = 218 + 189 * cos(i * 4.25) + 10 * sin(seconds * 0.51 + i)
    const brightness = 0.55 + 0.34 * cos(i + seconds * 0.8)
    if (i % 11 === 7) star(ctx, x, y, 5 + 3 * brightness, brightness)
    else if (i % 19 === 1) aura(ctx, x, y, 24, 24, '#fff0bd', 0.4 * brightness)
    else oval(ctx, x, y, 1.3, 1.3, `rgba(255,248,215,${brightness})`)
  }
  aura(ctx, 360, 398, 148, 12, '#833b69', 0.45)
}

// The first curve is also the guide's route along the rim of each petal.
function makePetal() {
  const path = new Path2D()
  path.moveTo(-PETAL_X, PETAL_Y)
  path.bezierCurveTo(-PETAL_CONTROL_X, PETAL_CONTROL_Y, PETAL_CONTROL_X, PETAL_CONTROL_Y, PETAL_X, PETAL_Y)
  path.bezierCurveTo(35, -31, 8, -3, 0, 6)
  path.bezierCurveTo(-8, -3, -35, -31, -PETAL_X, PETAL_Y)
  return path
}

let petal
let reflection

function drawPetal(ctx, index, seconds, position) {
  const [tip, mid, dark, edge] = palettes[index]
  const distance = position - (index + 0.5) / palettes.length
  const shine = Math.max(0, cos(turn * distance)) ** 6
  const sway = cos(0.89 * seconds + index)
  ctx.save()
  ctx.rotate(index * turn / palettes.length)
  ctx.save()
  ctx.translate(0, 6)
  ctx.fillStyle = '#68203935'
  ctx.fill(petal)
  ctx.restore()
  ctx.fillStyle = linear(ctx, 22, -185, -15, 2, tip, mid, dark, edge)
  ctx.fill(petal)

  ctx.save()
  ctx.clip(petal)
  aura(ctx, -29, -138, 53, 63, '#fff6df', 0.8 + 0.04 * sway, 0.67)
  aura(ctx, 33, -98, 53, 67, dark, 0.8, 0.26)
  aura(ctx, 10, -132, 68, 84, '#ffeac5', 0.38 * shine)
  aura(ctx, 28, -46, 53, 74, tip, 0.68, 0.4)
  for (let i = 0; i < 28; i++) {
    const spread = (i / 27 - 0.5) * 2
    ctx.beginPath()
    ctx.moveTo(4 * spread, -8)
    ctx.bezierCurveTo(39 * spread, -80, 68 * spread - 10 + sway * 4, -86, 74 * spread + sway * 6, -181)
    ctx.strokeStyle = i % 6 === 0 ? '#ffe2bf42' : '#fff7fa22'
    ctx.lineWidth = 0.85
    ctx.stroke()
  }
  ctx.fillStyle = linear(ctx, 0, -163, 15, -65, '#ffefcb93', '#fffdee22', '#fffce509')
  ctx.fill(reflection)
  oval(ctx, -26, -154, 21, 5, '#fffdf3bd', -0.72)
  oval(ctx, -45, -132, 4, 2, '#fffbd9dc', -0.7)
  ctx.save()
  ctx.translate(0, -5)
  ctx.scale(0.91, 0.92)
  ctx.strokeStyle = linear(ctx, 5, -178, 2, -10, '#fff7d1ec', '#ffefc153', '#ffeae30d')
  ctx.lineWidth = 2.2
  ctx.stroke(petal)
  ctx.restore()
  for (let i = 0; i < 22; i++) {
    const x = sin(i * 55.6 + index) * 52
    const y = -109 + 47 * cos(6.72 * i + index) + 5 * sway
    oval(ctx, x, y, 1.45, 0.93, '#fff9df6b')
  }
  ctx.restore()

  ctx.strokeStyle = '#fffad8a0'
  ctx.lineWidth = 1.8
  ctx.stroke(petal)
  ctx.restore()
}

function drawCenter(ctx, seconds) {
  for (let i = 0; i < 30; i++) {
    const angle = i * turn / 30
    const radius = 38 + 3 * cos(i * turn / 6 + 0.23 * seconds)
    oval(ctx, radius * sin(angle), radius * cos(angle), 1.9, 1.9, '#fff1c5b6')
  }
  aura(ctx, 0, 0, 55, 55, '#541d4f', 0.65)
  const heart = ramp(ctx.createRadialGradient(-10, -14, 1, 0, 0, 29),
    '#ffe3c0', '#9f5e91', '#591c4e', '#431636', '#a95175')
  oval(ctx, 0, 0, 29, 29, heart)
  ctx.strokeStyle = '#ffedca'
  ctx.lineWidth = 2
  ctx.stroke()
  oval(ctx, -10, -13, 6, 2.5, '#fff6dcda', -0.48)
}

export function drawBlossom(ctx, seconds, position) {
  petal ??= makePetal()
  reflection ??= new Path2D('M-82-99Q-36-89 1-123Q44-156 77-116L77-211H-90Z')
  drawBackdrop(ctx, seconds)
  ctx.save()
  ctx.translate(FLOWER_X, FLOWER_Y)
  for (const index of [3, 2, 1, 4, 0]) drawPetal(ctx, index, seconds, position)
  drawCenter(ctx, seconds)
  ctx.restore()
}
