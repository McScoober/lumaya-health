// The painted petals and the trace guide share the same outer Bézier curve.
export const FLOWER_X = 360
export const FLOWER_Y = 227
export const PETAL_X = 80 * Math.sin(Math.PI / 5)
export const PETAL_Y = -80 * Math.cos(Math.PI / 5)
export const PETAL_CONTROL_X = 107
export const PETAL_CONTROL_Y = -218
export const PATH_STEPS = 600

// Equally spaced samples keep the light at the same speed around the tips
// and in the valleys. Rotate one sampled petal to build the other four.
function buildPath() {
  const steps = PATH_STEPS / 5
  const samples = []
  let length = 0
  for (let i = 0; i <= steps * 4; i++) {
    const t = i / (steps * 4)
    const u = 1 - t
    const x = PETAL_X * (t ** 3 - u ** 3) + 3 * PETAL_CONTROL_X * u * t * (t - u)
    const y = PETAL_Y * (u ** 3 + t ** 3) + 3 * PETAL_CONTROL_Y * u * t
    if (i) length += Math.hypot(x - samples[i - 1].x, y - samples[i - 1].y)
    samples.push({ x, y, length })
  }
  const points = []
  for (let petal = 0; petal < 5; petal++) {
    const angle = 2 * Math.PI * petal / 5
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    let j = 1
    for (let i = 0; i < steps; i++) {
      const distance = length * i / steps
      while (samples[j].length < distance) j++
      const a = samples[j - 1]
      const b = samples[j]
      const fraction = (distance - a.length) / (b.length - a.length)
      const x = a.x + (b.x - a.x) * fraction
      const y = a.y + (b.y - a.y) * fraction
      points.push([FLOWER_X + x * cos - y * sin, FLOWER_Y + x * sin + y * cos])
    }
  }
  return points
}

export const petalPath = buildPath()

export function wrapStep(step) {
  return (step % PATH_STEPS + PATH_STEPS) % PATH_STEPS
}

export function pointOnPath(position) {
  const n = wrapStep(position * PATH_STEPS)
  const i = Math.floor(n)
  const a = petalPath[i]
  const b = petalPath[(i + 1) % PATH_STEPS]
  return [a[0] + (b[0] - a[0]) * (n - i), a[1] + (b[1] - a[1]) * (n - i)]
}

export function nearestStep(x, y, previous = null) {
  let best = Infinity
  let index = null
  for (let i = 0; i < PATH_STEPS; i++) {
    const [px, py] = petalPath[i]
    // Favour a continuous stroke between neighbouring petals on small screens.
    const gap = previous === null ? 0 : Math.abs(previous - i)
    const distance = (px - x) ** 2 + (py - y) ** 2
    const cost = distance + (Math.min(gap, PATH_STEPS - gap) * .2) ** 2
    if (distance <= 100 ** 2 && cost < best) {
      best = cost
      index = i
    }
  }
  return index
}

// Cover the shorter arc between pointer events, including either direction
// across the seam. A new touch never fills the gap left by the last stroke.
export function traceBetween(ink, previous, next) {
  const start = previous ?? next
  const delta = wrapStep(next - start + PATH_STEPS / 2) - PATH_STEPS / 2
  for (let j = 0; j <= Math.abs(delta); j++) ink.add(wrapStep(start + j * Math.sign(delta)))
}
