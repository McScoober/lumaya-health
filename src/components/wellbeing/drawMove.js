const turn = 2 * Math.PI
const plum = '#3e214e'
const berry = '#754166'
const rose = '#b17899'
const petalColours = ['#ff597f', '#d56f9e', '#baa0dc', '#8b467b', '#ffadbf']

function gradient(ctx, x, y, x2, y2, ...colours) {
  const paint = ctx.createLinearGradient(x, y, x2, y2)
  colours.forEach((colour, i) => paint.addColorStop(i / (colours.length - 1), colour))
  return paint
}

function oval(ctx, x, y, rx, ry, colour, tilt = 0) {
  ctx.fillStyle = colour
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, tilt, 0, turn)
  ctx.fill()
}

function fill(ctx, path, colour) {
  ctx.fillStyle = colour
  ctx.fill(new Path2D(path))
}

function line(ctx, path, colour, width = 1.5) {
  ctx.strokeStyle = colour
  ctx.lineWidth = width
  ctx.stroke(new Path2D(path))
}

function glow(ctx, x, y, radius, colour) {
  const halo = ctx.createRadialGradient(x, y, 0, x, y, radius)
  halo.addColorStop(0, colour)
  halo.addColorStop(1, colour.slice(0, 7) + '00')
  oval(ctx, x, y, radius, radius, halo)
}

function hairpin(ctx, x, y) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(-.14)
  ctx.globalAlpha = .93
  for (const colour of petalColours) {
    oval(ctx, 0, -9, 7, 10, gradient(ctx, -5, -18, 5, 0, '#fff1d9', colour, colour + '82'))
    ctx.rotate(turn / 5)
  }
  oval(ctx, 0, 0, 2.8, 2.8, '#461535')
  ctx.restore()
}

function backdrop(ctx, seconds) {
  ctx.fillStyle = gradient(ctx, 0, 387, 713, 40, '#a285ae', '#deb5d4', '#f8d5cb', '#ffefda')
  ctx.fillRect(0, 0, 720, 432)
  glow(ctx, 360, 156, 247, '#fff2d9ae')
  for (let i = 0; i < 13; i++) {
    const x = 360 + Math.cos(8.14 * i + .05 * seconds) * (295 + 37 * Math.sin(i))
    const y = 458 - ((i * 157 + 4 * seconds) % 486)
    const r = 15 + 8 * Math.cos(i * 3.9)
    oval(ctx, x, y, r, r, gradient(ctx, x - r, y - r, x + r, y + r, '#fffcf657', '#c69eca12', '#ffefc863'))
    ctx.strokeStyle = '#fffef26c'
    ctx.lineWidth = 1.2
    ctx.stroke()
    oval(ctx, x - .38 * r, y - .56 * r, r * .22, r * .095, '#fffff9bd', -.65)
  }
}

// The water rises with the gesture, then settles as the shoulders or hands return.
function drop(ctx, x, y, lift, sway) {
  const r = 32 + 4 * lift
  const level = -lift * 21
  glow(ctx, x, y, 70, '#ffe8e19b')
  ctx.save()
  ctx.translate(x, y)
  oval(ctx, 0, 0, r, r, gradient(ctx, -r, -r, r, r, '#fffdec95', '#ffa8c840', '#88609d52', '#fffbd9a7'))
  ctx.clip()
  ctx.beginPath()
  ctx.moveTo(-41, level)
  ctx.bezierCurveTo(-12, level + sway * 13, 9, level - sway * 13, 41, level)
  ctx.lineTo(41, 42)
  ctx.lineTo(-41, 42)
  ctx.closePath()
  ctx.fillStyle = gradient(ctx, 0, level, 0, 39, '#fff4c6bc', '#fba9d5b9', '#9d82e195')
  ctx.fill()
  ctx.strokeStyle = '#fff5dacd'
  ctx.lineWidth = 1.9
  ctx.stroke()
  oval(ctx, -13, -18, 7, 3, '#ffffffcf', -.63)
  ctx.restore()
  ctx.beginPath()
  ctx.arc(x, y, r, 0, turn)
  ctx.lineWidth = 1.6
  ctx.strokeStyle = '#fff7e5ed'
  ctx.stroke()
}

function shoulders(ctx, lift, sway, rest) {
  const x = 218 - 8 * sway
  const y = 274 - 25 * lift
  const hair = gradient(ctx, 284, 130, 422, 18, plum, berry, rose)
  fill(ctx, 'M323 151C326 182 322 211 303 221L301 233Q360 302 419 233L417 221C399 208 397 193 398 151Z',
    gradient(ctx, 305, 166, 431, 243, plum, berry, rose))
  fill(ctx, 'M292 120C275 78 314 38 361 39C420 36 442 79 427 131Q422 158 392 181C375 198 344 197 323 176Q295 155 292 120Z', hair)
  oval(ctx, 293, 136, 8, 16, berry, -.35)
  oval(ctx, 426, 136, 8, 16, rose, .35)
  oval(ctx, 362, 48, 42, 36, hair, .15)
  oval(ctx, 344, 32, 24, 15, hair, -.27)
  line(ctx, 'M329 37Q358 4 389 32M322 60Q346 43 394 51', '#d9fbf863')
  hairpin(ctx, 383, 61)
  line(ctx, 'M294 116Q288 72 326 56M306 154Q334 192 362 188M419 85Q429 99 424 120', '#ffffff3a')

  // Mirror the shoulder curves around the spine, with the head held still.
  ctx.beginPath()
  ctx.moveTo(x - 40, 465)
  ctx.quadraticCurveTo(x - 54, y + 12, x - 12, y - 13)
  ctx.bezierCurveTo(x + 17, y - 32, 267, 243, 303, 221)
  ctx.quadraticCurveTo(360, 254, 417, 221)
  ctx.bezierCurveTo(453, 243, 703 - x, y - 32, 732 - x, y - 13)
  ctx.quadraticCurveTo(774 - x, y + 12, 760 - x, 465)
  ctx.fillStyle = gradient(ctx, 173, 312, 551, 260, plum, berry, rose)
  ctx.fill()
  line(ctx, 'M303 221Q360 255 417 221M293 226Q360 266 427 226', '#f0fffa56', 1.7)
  line(ctx, 'M360 257Q358 314 360 383', '#eefff52e')
  for (const mirror of [false, true]) {
    ctx.save()
    if (mirror) {
      ctx.translate(720, 0)
      ctx.scale(-1, 1)
    }
    const u = x + 17
    const v = y + 10
    ctx.beginPath()
    ctx.moveTo(u - 63, 460)
    ctx.quadraticCurveTo(u - 73, v + 11, u - 36, v - 17)
    ctx.quadraticCurveTo(u, v - 34, u + 27, v + 9)
    ctx.quadraticCurveTo(u + 1, 391, u + 12, 466)
    ctx.fillStyle = gradient(ctx, u - 66, v, u + 29, 400, mirror ? rose : berry, plum + '00')
    ctx.fill()
    line(ctx, `M${u + 9} ${v + 21}Q${u - 5} ${v + 53} ${u + 6} 438`, '#fffbeb31', 1.3)
    line(ctx, `M322 300Q318 ${v - 12} ${u + 26} ${v - 22}`, '#fffbeb30', 1.7)
    ctx.restore()
    if (!rest) drop(ctx, mirror ? 720 - x - 11 : x + 11, y + 12, lift, sway)
  }
}

// Rotate at the shoulder and elbow separately so the wrist follows an arc
// and the arm keeps its length throughout a reach.
function arm(ctx, far, lift, sway) {
  const amount = (lift + 1) / 2
  const upper = 1.32 - 1.2 * amount
  const lower = -.23 + .22 * amount
  ctx.save()
  ctx.translate(far ? 402 : 310, far ? 262 : 284)
  ctx.rotate(upper)
  fill(ctx, 'M-41 0C-41 -43 -1 -58 46 -49L154 -35Q196 -30 184 14Q172 42 144 40L24 50Q-42 53 -41 0Z',
    gradient(ctx, 0, -50, 0, 51, far ? berry : rose, far ? plum : berry, plum))
  line(ctx, 'M-31 -20Q-6 -53 45 -41L136 -30', '#fff8ed59', 2)
  ctx.translate(152, 0)
  ctx.rotate(lower - upper)
  fill(ctx, 'M115 -19Q140 -13 163 -23C182 -29 196 -16 221 -12Q240 -8 234 -1Q229 11 196 16Q169 21 151 16L116 17Z',
    gradient(ctx, 146, -26, 158, 23, rose, far ? plum : berry))
  line(ctx, 'M159 -14Q176 -23 190 -17L214 -11M194 6Q219 7 232 -1', '#ffe2d661', 1.8)
  fill(ctx, 'M-30 7Q-40 -39 9 -39L137 -26L137 25L20 40Q-27 43 -30 7Z',
    gradient(ctx, 0, -40, 0, 44, far ? berry : rose, far ? plum : berry, plum))
  line(ctx, 'M25 -34L126 -23M126 -24V24M132 -25V24', '#ffebee55', 1.8)
  if (!far) {
    ctx.translate(110, 0)
    ctx.rotate(-lower)
    drop(ctx, 0, 0, lift, sway)
  }
  ctx.restore()
}

function reach(ctx, seated, lift, sway) {
  ctx.save()
  ctx.translate(-29, seated ? 19 : 0)
  ctx.scale(.9, .9)
  if (seated) {
    fill(ctx, 'M183 500L157 299Q156 279 173 279L221 281Q234 282 236 299L251 500Z',
      gradient(ctx, 160, 290, 225, 430, '#bd8299', '#73456c'))
    line(ctx, 'M169 295L194 498', '#ffe1ce8c', 3)
  }
  arm(ctx, true, lift, sway)
  fill(ctx, 'M315 119Q319 52 400 64Q456 77 456 119L457 128Q475 153 471 156L460 159L461 167L455 172L459 178L451 181Q451 202 427 198L414 196Q406 217 443 238L374 290L313 230Q361 219 350 183Q319 163 315 119Z',
    gradient(ctx, 303, 145, 463, 208, plum, berry, rose))
  const hair = gradient(ctx, 256, 107, 431, 37, plum, berry, rose)
  oval(ctx, 295, 85, 43, 42, hair, .8)
  oval(ctx, 285, 66, 33, 26, hair)
  fill(ctx, 'M340 185C283 135 288 41 378 39Q442 36 459 101Q417 97 391 76Q380 116 355 133Q344 152 355 183Z', hair)
  line(ctx, 'M262 80Q289 32 323 63M316 83Q363 33 411 59M315 100Q344 58 389 56', '#fffde44a', 1.8)
  hairpin(ctx, 318, 96)
  line(ctx, 'M427 132Q437 141 446 131M429 121Q437 116 445 121', '#ffefdea0', 2)
  oval(ctx, 354, 161, 4, 4, '#ffefcc')
  fill(ctx, 'M235 505Q246 300 267 254Q288 225 330 218Q373 234 412 215Q474 247 476 334Q471 424 504 505Z',
    gradient(ctx, 249, 409, 469, 244, plum, berry, rose))
  line(ctx, 'M325 220Q365 255 420 222', '#fff7ea52', 2)
  arm(ctx, false, lift, sway)
  ctx.restore()
}

function footPress(ctx, seated, lift, sway) {
  const press = (lift + 1) / 2
  oval(ctx, 360, 366, 254, 28, '#77457228')
  if (seated) {
    fill(ctx, 'M213 28H507L482 351H462L475 59H245L258 351H238Z', '#93557970')
    fill(ctx, 'M194 0H526V65Q526 82 507 82H213Q194 82 194 65Z',
      gradient(ctx, 0, 0, 0, 82, '#d7a0af', '#92547b'))
  }
  for (const side of [-1, 1]) {
    ctx.save()
    ctx.translate(360, 0)
    ctx.scale(side, 1)
    const x = seated ? 104 : 84
    ctx.translate(x, 0)
    // Two rings travel across the floor as the soles take the pressure.
    for (let i = 0; i < 2; i++) {
      ctx.beginPath()
      ctx.ellipse(9, 365, 75 + 28 * press + i * 14, 16 + 9 * press + i * 5, 0, 0, turn)
      ctx.strokeStyle = i ? '#fffbee80' : '#fffbeabf'
      ctx.lineWidth = 2
      ctx.stroke()
    }
    // Anchor the sole to the floor, compressing only the fabric and shoe.
    ctx.translate(0, 365)
    ctx.scale(1 + .03 * press, 1 - .045 * press)
    fill(ctx, 'M-36 -156H39L35 -64L-33 -50Z', gradient(ctx, -34, 0, 38, 0, plum, berry, rose))
    fill(ctx, seated
      ? 'M-66 -430Q-81 -365 -64 -314L-45 -132Q0 -117 49 -132L73 -309Q80 -380 60 -430Z'
      : 'M-85 -410L-45 -132Q0 -117 49 -132L64 -412Z',
    gradient(ctx, -65, -255, 77, -275, plum, berry, rose))
    line(ctx, 'M-46 -145Q-12 -132 48 -145M-47 -151Q-12 -138 49 -151M40 -163L53 -304', '#fff5e857', 2)
    if (seated) line(ctx, 'M-51 -353Q-1 -383 53 -351', '#fff4e94a', 2)
    fill(ctx, 'M-37 -90Q-55 -85 -54 -39L-50 -13Q-20 3 67 -4Q88 -10 81 -39Q77 -52 54 -70L30 -94Q19 -102 3 -93Q-10 -85 -37 -90Z',
      gradient(ctx, -37, -7, 64, -87, plum, berry, rose))
    fill(ctx, 'M-53 -24Q-3 -8 82 -25L82 -11Q82 0 44 0H-24Q-54 0 -53 -12Z', '#f9dccd')
    line(ctx, 'M-37 -48Q19 -65 69 -44M-45 -36Q0 -23 77 -34', '#fff5dd60', 2)
    line(ctx, 'M-8 -81L32 -84M-6 -72L39 -75M-3 -64L46 -66', '#ffe5cfbc', 3.5)
    ctx.restore()
    drop(ctx, 360 + side * x, 188 + 27 * press, lift, sway)
  }
}

export function drawMove(ctx, seconds, move, position) {
  // Six slow cycles per 30-second step. Skips land at the next starting pose.
  const phase = seconds % 5 / 5 * turn - Math.PI / 2
  const lift = Math.sin(phase)
  const sway = Math.cos(phase)
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  backdrop(ctx, seconds)
  if (move === 'reach') reach(ctx, position === 'seated', lift, sway)
  else if (move === 'feet') footPress(ctx, position === 'seated', lift, sway)
  else if (move === 'rest') shoulders(ctx, -1, 0, true)
  else shoulders(ctx, lift, sway, false)
}
