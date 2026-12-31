const { PI, sin, cos } = Math
const turn = 2 * PI
const palettes = [
  ['#ffebdc', '#ff7288', '#b91e58', '#ffe0ad'],
  ['#ffddce', '#e4729d', '#902257', '#ffb790'],
  ['#fcf2ff', '#c5a1e5', '#8356ae', '#b9e2ff'],
  ['#f7b5cd', '#9d4a89', '#541541', '#ec99d6'],
  ['#fff5d5', '#ffa1a4', '#b9466d', '#ffd498'],
]

function ease(value) {
  const x = Math.max(0, Math.min(1, value))
  return x * x * (3 - 2 * x)
}

function ramp(gradient, ...colors) {
  colors.forEach((color, i) => gradient.addColorStop(i / (colors.length - 1), color))
  return gradient
}

function linear(ctx, x, y, endX, endY, ...colors) {
  return ramp(ctx.createLinearGradient(x, y, endX, endY), ...colors)
}

function oval(ctx, x, y, width, height, color, rotation = 0) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, width, height, rotation, 0, turn)
  ctx.fill()
}

function glow(ctx, x, y, width, height, color, opacity) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(width, height)
  ctx.globalAlpha *= opacity
  const light = ramp(ctx.createRadialGradient(0, 0, 0, 0, 0, 1), color, color + '69', color + '00')
  oval(ctx, 0, 0, 1, 1, light)
  ctx.restore()
}

function sparkle(ctx, x, y, radius, opacity) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(0.75 * radius, radius)
  ctx.globalAlpha *= opacity
  glow(ctx, 0, 0, 3.45, 2.6, '#fff4bd', 0.55)
  ctx.beginPath()
  ctx.moveTo(0, -1.25)
  for (let i = 0; i < 4; i++) {
    ctx.bezierCurveTo(0.08, -0.23, 0.16, -0.09, 1.25, 0)
    ctx.rotate(PI / 2)
  }
  ctx.fillStyle = '#fffde9'
  ctx.fill()
  ctx.restore()
}

// Keep flecks in the same places when replaying or seeking through a session.
function makeFlecks() {
  let seed = 4196
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  return Array.from({ length: 127 }, () => ({ x: random() * 720, y: random() * 432, size: random() ** 3 }))
}

const flecks = makeFlecks()

function drawSky(ctx, time, bloom) {
  ctx.fillStyle = linear(ctx, 51, 437, 575, -36, '#875591', '#d98ea6', '#ffd7b7', '#f8d0cb')
  ctx.fillRect(0, 0, 720, 432)
  glow(ctx, 100 + 35 * sin(0.36 * time), 23, 415, 427, '#ffe5cc', 0.82)
  glow(ctx, 634, 411, 342, 358, '#a48cd5', 0.93)
  glow(ctx, 605, 26, 242, 243, '#fff8d5', 0.76)
  glow(ctx, 358, 210, 256, 246, '#fff9df', 0.75)
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.translate(360, 212)
    ctx.rotate(-0.28 + 0.014 * sin(time * 0.4) + i * 0.32)
    ctx.scale(1, 0.38 + i * 0.095)
    ctx.beginPath()
    ctx.arc(0, 0, 273 + 0.7 * i, 0, turn)
    ctx.strokeStyle = linear(ctx, -267, 101, 261, -86, '#fff9f900', '#fff2cd9e', '#fff3ee32', '#fff3d39b', '#fffffb00')
    ctx.lineWidth = i === 0 ? 1.85 : 1.28
    ctx.stroke()
    ctx.restore()
  }
  flecks.forEach((fleck, i) => {
    const x = fleck.x + sin(i + time * 0.33) * 7
    const y = fleck.y + cos(i + time * 0.51) * 9
    const radius = 0.67 + 1.44 * fleck.size
    ctx.globalAlpha = (0.43 + 0.32 * sin(time * 0.72 + i * 0.58)) * (1 - 0.72 * bloom)
    if (i % 19 === 2) sparkle(ctx, x, y, 4.2 + fleck.size * 3, 0.96)
    else oval(ctx, x, y, radius, radius, '#fff9df')
  })
  ctx.globalAlpha = 1
  glow(ctx, 360, 392, 195 - 69 * bloom, 19, '#854068', 0.4)
  glow(ctx, 360, 389, 142 - 66 * bloom, 10, '#fff6c9', 0.35)
}

function drawTrail(ctx, angle, distance, flatten, waiting, x, y) {
  ctx.save()
  ctx.globalAlpha = waiting * 0.65
  ctx.strokeStyle = linear(ctx, sin(angle - 0.72) * distance, -cos(angle - 0.72) * distance * 0.63,
    x, y, '#fff2dd00', '#fff8df63', '#fffbd7ca')
  for (let i = 0; i < 3; i++) {
    ctx.beginPath()
    for (let step = 0; step <= 48; step++) {
      const offset = 1 - step / 48
      const theta = angle - offset * 0.72
      const radius = distance + offset * (13 + i * 5)
      ctx.lineTo(sin(theta) * radius, -cos(theta) * radius * flatten)
    }
    ctx.lineWidth = 1.25 - 0.28 * i
    ctx.stroke()
  }
  ctx.restore()
}

let petalPath

function drawGlass(ctx, index, rotation, time) {
  petalPath ??= new Path2D('M0 1C-.47 1 -.91 .42 -.91 -.19C-.91 -.74 -.51 -1.22 0 -1.22C.53 -1.22 .91 -.74 .91 -.19C.91 .42 .47 1 0 1Z')
  const [light, mid, dark, edge] = palettes[index]
  ctx.save()
  ctx.clip(petalPath)
  // Keep the highlights facing the same light as the petal turns.
  const lx = -0.39 * cos(rotation) - 0.44 * sin(rotation)
  const ly = 0.39 * sin(rotation) - 0.44 * cos(rotation)
  const glass = ctx.createRadialGradient(lx, ly, 0, 0, -0.08, 1.22)
  glass.addColorStop(0, light)
  glass.addColorStop(0.25, mid)
  glass.addColorStop(0.61, dark)
  glass.addColorStop(0.79, mid)
  glass.addColorStop(0.94, edge)
  glass.addColorStop(1, light)
  ctx.fillStyle = glass
  ctx.globalAlpha *= 0.88
  ctx.fillRect(-1, -1.3, 2, 2.5)
  ctx.save()
  ctx.rotate(-rotation)
  glow(ctx, 0.02, 0.34, 0.87, 0.76, dark, 0.91)
  glow(ctx, 0.38, 0.5, 0.69, 0.53, edge, 0.87)
  glow(ctx, -0.26, -0.46, 0.56, 0.53, light, 0.83)
  ctx.beginPath()
  ctx.moveTo(-1.3, -1.4)
  ctx.lineTo(1.32, -1.4)
  ctx.lineTo(1.33, -0.57)
  ctx.bezierCurveTo(0.83, -0.83, 0.39, -0.54, -0.13, -0.21)
  ctx.bezierCurveTo(-0.73, 0.2, -1.21, 0.13, -1.36, -0.08)
  ctx.closePath()
  ctx.fillStyle = linear(ctx, -0.74, -0.84, 0.74, 0.13, '#ffffefae', '#fffdef33', '#fff4ce17')
  ctx.fill()
  ctx.restore()

  ctx.save()
  ctx.lineWidth = 0.042
  ctx.strokeStyle = linear(ctx, -0.85, -0.3, 0.87, 0.1, '#fff0d4ab', light + '16', '#fffefdcb', light + '21')
  ctx.scale(0.903, 0.905)
  ctx.stroke(petalPath)
  ctx.restore()
  ctx.save()
  ctx.rotate(-rotation)
  ctx.beginPath()
  ctx.ellipse(0.16, 0.25, 0.72, 0.48, -0.58, 0.54, 2.11)
  ctx.lineWidth = 0.045
  ctx.strokeStyle = '#fffbd8cc'
  ctx.stroke()
  ctx.restore()
  for (let i = 0; i < 15; i++) {
    const angle = i * 7.29 + index + time * 0.22
    const radius = 0.42 + 0.31 * cos(i * 8 + index)
    const size = 0.009 + 0.0015 * (i % 5)
    oval(ctx, radius * cos(angle), -0.12 + radius * sin(angle), size, size, light + 'af')
  }
  ctx.rotate(-rotation)
  oval(ctx, -0.43, -0.62, 0.192, 0.063, '#fffdf6cf', -0.51)
  oval(ctx, -0.19, -0.728, 0.045, 0.043, '#ffffffbf')
  ctx.restore()

  ctx.lineWidth = 0.026
  ctx.strokeStyle = linear(ctx, -0.73, -0.94, 0.4, 0.9, '#fffffff7', light + '99', mid + 'cd', '#fff9cee8')
  ctx.stroke(petalPath)
}

export function drawPetalOrbit(ctx, elapsedSeconds, progress) {
  const bloom = ease(progress)
  // Only the shimmer and hover run in real time. The sweep stays within the
  // same arc for every session, with one petal settling in each fifth.
  const speed = 1 - 0.36 * progress
  const time = elapsedSeconds * speed
  const sweep = -0.31 + 0.518 * progress * speed
  ctx.lineCap = 'round'
  drawSky(ctx, time, bloom)
  ctx.translate(360, 213 + 4 * sin(time * 0.75))
  for (const i of [3, 2, 1, 4, 0]) {
    const settled = ease(5 * progress - i + 0.02)
    const waiting = 1 - settled
    const base = i * turn / 5 + 0.07 * (1 - bloom)
    const angle = base + (sweep + 0.067 * sin(time * 0.46 + i)) * waiting
    const distance = 73 * settled + (213 + 18 * cos(time * 0.48 + i)) * waiting
    const flatten = 0.595 + 0.405 * settled
    const x = sin(angle) * distance
    const y = -cos(angle) * distance * flatten
    const radius = 73 * settled + (40 + 3.9 * cos(i + 0.66 * time)) * waiting
    const rotation = angle - 0.73 * waiting
    if (waiting > 0.05) drawTrail(ctx, angle, distance, flatten, waiting, x, y)
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(rotation)
    ctx.scale(radius * (0.9 + 0.09 * waiting), radius)
    drawGlass(ctx, i, rotation, time)
    ctx.restore()
    if (settled > 0 && settled < 1) {
      const glint = sin(settled * PI) ** 4
      glow(ctx, x - radius * 0.35, y - radius * 0.57, 41, 41, '#fff8c1', glint * 0.85)
      sparkle(ctx, x - radius * 0.37, y - radius * 0.55, 11, glint)
    }
  }

  const r = 36 - 13 * bloom
  glow(ctx, 0, 0, r * 2, r * 2, '#481539', 0.41)
  const center = ramp(ctx.createRadialGradient(-0.28 * r, -0.4 * r, 0, 0, 0, r),
    '#ffe0bd', '#ac5993', '#5d184e', '#330e32', '#923b70')
  oval(ctx, 0, 0, r, r, center)
  ctx.strokeStyle = '#ffeac6e3'
  ctx.lineWidth = 1.7
  ctx.stroke()
  oval(ctx, -r * 0.28, -r * 0.47, r * 0.23, r * 0.093, '#fff8ead9', -0.54)
  glow(ctx, 0, 0, r * 2.4, r * 2.4, '#fff1d3', 0.65 * sin(progress * 5 * PI) ** 8)
}
