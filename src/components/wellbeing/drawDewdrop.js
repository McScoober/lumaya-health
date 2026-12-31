const { sin, cos, sqrt, PI } = Math
const turn = 2 * PI
const radius = 159
const petalColors = [
  ['#ffb59a', '#fd4b74', '#ad164c'],
  ['#ffa8be', '#cc5789', '#712658'],
  ['#ffe6ff', '#b08ad6', '#684194'],
  ['#c489b9', '#80386e', '#471733'],
  ['#ffd5cf', '#fc96aa', '#bb366c'],
]
let petal

function gradient(paint, colors) {
  colors.forEach((color, i) => paint.addColorStop(i / (colors.length - 1), color))
  return paint
}

export function drawDewdrop(ctx, elapsedSeconds, progress) {
  // The water drains over the whole timer. The flower and ripples keep their own pace.
  const amount = 1 - progress
  const level = 99 - 240 * amount
  const time = elapsedSeconds * (0.88 - 0.31 * progress)
  const linear = (x, y, endX, endY, ...colors) =>
    gradient(ctx.createLinearGradient(x, y, endX, endY), colors)
  const radial = (x, y, r, ...colors) =>
    gradient(ctx.createRadialGradient(x, y, 0, x, y, r), colors)

  function oval(x, y, rx, ry, paint, alpha = 1, angle = 0) {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.fillStyle = paint
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, angle, 0, turn)
    ctx.fill()
    ctx.restore()
  }

  function haze(x, y, rx, ry, color, alpha, angle = 0) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(rx, ry)
    oval(0, 0, 1, 1, radial(0, 0, 1, color, color + '00'), alpha)
    ctx.restore()
  }

  function gleam(x, y, r, alpha) {
    ctx.save()
    ctx.globalAlpha *= alpha
    ctx.translate(x, y)
    ctx.scale(r * 0.76, r)
    haze(0, 0, 3.5, 3.5, '#ffebbc', 0.73)
    ctx.beginPath()
    ctx.moveTo(0, -1)
    for (let i = 0; i < 4; i++) {
      ctx.quadraticCurveTo(0, 0, 1, 0)
      ctx.rotate(PI / 2)
    }
    ctx.fillStyle = '#fffdf4'
    ctx.fill()
    ctx.restore()
  }

  function wave(x, back = false) {
    const depth = back ? sqrt(Math.max(0, 1 - (x * x + level * level) / (radius * radius))) : 0
    return level + 8 * sin(x / 51 + time * 0.86 + (back ? 0.44 : 0))
      + 4 * cos(x / 82 - time * 0.42) - 15 * depth
  }

  // Extend the sides beyond the glass so only the waterline is visible when stroked.
  function waterPath(back) {
    const path = new Path2D()
    path.moveTo(-162, wave(-162, back))
    for (let x = -159; x <= 162; x += 3) path.lineTo(x, wave(x, back))
    path.lineTo(163, 170)
    path.lineTo(-162, 170)
    path.closePath()
    return path
  }

  function flower(submerged) {
    petal ??= new Path2D('M0 9 C-17 4 -34 -20 -31 -42 C-27 -80 27 -80 31 -42 C34 -19 18 4 0 9Z')
    ctx.save()
    ctx.translate(1 + 4 * sin(0.48 * time), -7 + 7 * sin(0.7 * time) - 6 * (amount - 0.5))
    ctx.rotate(-0.1 + 0.154 * sin(time * 0.49))
    const size = 1.46 + 0.052 * sin(0.88 * time) + amount * 0.1
    ctx.scale(size * (submerged ? 1.045 : 1), size * (submerged ? 0.985 : 1))
    for (const i of [3, 2, 1, 4, 0]) {
      const [tip, mid, base] = petalColors[i]
      ctx.save()
      ctx.rotate(turn * i / 5 + 0.042 * sin(0.6 * time + i))
      ctx.scale(1, 1 + 0.05 * sin(time * 0.93 + i))
      ctx.fillStyle = linear(-13, -68, 7, 6, tip, mid, base)
      ctx.globalAlpha = 0.91
      ctx.fill(petal)
      ctx.clip(petal)
      haze(-16, -49, 28, 14, '#fff5de', 0.41, -0.8)
      haze(12, -21, 30, 44, base, 0.4, 0.38)
      haze(8, -49, 25, 11, tip, 0.54, 0.79)
      ctx.strokeStyle = linear(0, -67, 0, 4, '#fff9efba', tip + '55', base + '30')
      ctx.lineWidth = 1.9
      ctx.stroke(petal)
      ctx.restore()
    }
    oval(0, 0, 10.4, 10.4, radial(-3, -5, 16, '#a24772', '#51103c', '#35112d'))
    ctx.restore()
  }

  function glint(r, start, end, width, paint) {
    ctx.beginPath()
    ctx.arc(0, 0, r, start, end)
    ctx.strokeStyle = paint
    ctx.lineWidth = width
    ctx.stroke()
  }

  ctx.fillStyle = linear(0, 0, 640, 440, '#18122d', '#4f2754', '#261b41', '#150f2c')
  ctx.fillRect(0, 0, 720, 432)
  haze(493 + 41 * sin(time * 0.39), 55, 351, 275, '#b45c8b', 0.81)
  haze(132, 88, 294, 252, '#604da2', 0.76)
  haze(320, 218, 293, 217, '#af739e', 0.77)
  haze(82, 384, 243, 221, '#25255d', 0.72)
  for (let i = 0; i < 53; i++) {
    const x = 354 + 342 * cos(i * 2.921) + 7 * sin(time * 0.44 + i)
    const y = 216 + 190 * sin(i * 5.43) + 12 * sin(i + time * 0.29)
    const alpha = 0.54 + 0.29 * sin(0.88 * time + i * 4.28)
    if (i % 11 === 0) gleam(x, y, 4 + alpha * 4, alpha)
    else if (i % 5 === 1) haze(x, y, 34, 34, '#ffeccd', alpha * 0.56)
    else oval(x, y, 1.5, 1.5, '#fff8ed', alpha * 0.77)
  }
  haze(360, 390, 164, 15, '#100a21', 0.43)
  haze(380, 390, 119, 9, '#d186b8', 0.7)

  ctx.save()
  ctx.translate(360 + 2 * sin(0.58 * time), 203 + 5 * sin(time * 0.93))
  haze(0, 0, 217, 214, '#fff3e4', 0.14)
  oval(0, 0, radius, radius, linear(-43, -160, 20, 160, '#b9a4df', '#724885', '#5b386a', '#352054', '#f2a2bc'))
  ctx.save()
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, turn)
  ctx.clip()
  haze(47, -83, 149, 117, '#e998b7', 0.77)
  haze(-69, 20, 87, 174, '#987ad1', 0.85)

  const back = waterPath(true)
  const front = waterPath(false)
  ctx.fillStyle = linear(-124, level, 107, 161, '#d88ebe', '#9169c7', '#612a79')
  ctx.fill(back)
  ctx.save()
  ctx.clip(back)
  haze(64, level + 21, 102, 100, '#ffb7ab', 0.63)
  haze(-67, level + 36, 82, 113, '#d1c2ff', 0.7)
  ctx.restore()

  // Refract just the part of the flower below the near edge of the water.
  flower(false)
  ctx.save()
  ctx.clip(front)
  flower(true)
  ctx.fillStyle = linear(-76, level, 27, 160, '#ffccdb48', '#b166a942', '#9869b763', '#fda5c697')
  ctx.fillRect(-162, -162, 324, 324)
  haze(-68, level + 14, 133, 35, '#ffeda5', 0.39, -0.14)
  haze(34, 143, 119, 29, '#ffefd3', 0.78, -0.27)
  for (let i = 0; i < 19; i++) {
    const x = 132 * sin(i * 3.847) + 4 * sin(time * 0.9 + i * 5)
    const bottom = sqrt(radius * radius - x * x)
    const surface = wave(x)
    const rise = (0.11 * i + time * (0.052 + 0.002 * (i % 5))) % 1
    const y = bottom + 5 - rise * (bottom - surface + 12)
    const r = 2.1 + 4 * (0.5 + 0.5 * sin(i * 121))
    if (y <= surface + r || y > bottom - r) continue
    oval(x, y, r, r, radial(x, y, r, '#fff0f000', '#ffcfeb19', '#ffe9e695'), 0.8)
    oval(x - r * 0.32, y - r * 0.46, r * 0.34, r * 0.17, '#fff9e3', 0.91, -0.29)
  }
  ctx.restore()

  ctx.lineWidth = 1.1
  ctx.strokeStyle = '#fff5ef84'
  ctx.stroke(back)
  ctx.lineWidth = 3.2
  ctx.strokeStyle = linear(-154, 0, 154, 0, '#f4e9fc80', '#fffbea', '#fff7dcab', '#fff6fe', '#fcf6e899')
  ctx.stroke(front)
  const sparkleX = 60 * cos(0.87 * time)
  gleam(sparkleX, wave(sparkleX), 5.5, 0.8)

  const rim = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  rim.addColorStop(0, '#b9b4fc00')
  rim.addColorStop(0.66, '#957abc00')
  rim.addColorStop(0.85, '#64358135')
  rim.addColorStop(0.91, '#67428255')
  rim.addColorStop(0.956, '#eab9eb5c')
  rim.addColorStop(0.989, '#fffbeaaf')
  rim.addColorStop(1, '#fff6e8ec')
  oval(0, 0, radius, radius, rim)
  ctx.restore()

  ctx.lineCap = 'round'
  glint(radius, 0, turn, 2.4, linear(-149, -70, 155, 73, '#fff8ee', '#f1eeff', '#ffe7b6', '#ffedff'))
  glint(149, 3.16, 4.52, 2.7, '#fffdfff0')
  glint(144, 0.22, 1.76, 2.6, '#ffe3d594')
  glint(151, 5.29, 6.06, 2.3, '#fff7e5d0')
  haze(-91, -95, 53, 27, '#ffffff', 0.85, -0.8)
  oval(-91, -98, 30, 8, '#fffcff', 0.9, -0.75)
  oval(-121, -66, 8, 4.3, '#ffffff', 0.89, -1.07)
  oval(90, 100, 36, 5.4, '#fff4e2', 0.84, -0.75)
  gleam(116, -109, 10 + 2 * sin(time), 0.95)
  gleam(-100, 118, 6, 0.67)
  ctx.restore()

  const fade = progress * progress * (3 - 2 * progress)
  ctx.fillStyle = '#110a20'
  ctx.globalAlpha = 0.06 + 0.82 * fade * fade
  ctx.fillRect(0, 0, 720, 432)
}
