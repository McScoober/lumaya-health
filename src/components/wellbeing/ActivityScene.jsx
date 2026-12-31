import { useLayoutEffect, useRef, useState } from 'react'
import { drawPetalOrbit } from './drawPetalOrbit.js'
import { drawDewdrop } from './drawDewdrop.js'
import { drawMove } from './drawMove.js'
import { drawPetalPath } from './drawPetalPath.js'

// A single, stationary grain tile keeps the glass highlights soft without
// generating fresh (and visibly flickering) noise on every frame.
function makeGrain(context) {
  const tile = document.createElement('canvas')
  tile.width = tile.height = 128
  const brush = tile.getContext('2d')
  const pixels = brush.createImageData(tile.width, tile.height)
  let seed = 175
  for (let i = 0; i < pixels.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = seed >>> 24
    pixels.data[i + 3] = 255
  }
  brush.putImageData(pixels, 0, 0)
  return context.createPattern(tile, 'repeat')
}

export default function ActivityScene({ settings, session, move, trace }) {
  const canvas = useRef(null)
  const grain = useRef(null)
  const lastTime = useRef(0)
  const { id, seconds, position, mode } = settings
  const { running, deadline, early, complete } = session
  // While playing, use the same absolute deadline as the timer. React's
  // once-per-second countdown shouldn't tear down the animation loop.
  const frozen = running ? null : session.remainingMs
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  useLayoutEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])

  // Reduced motion keeps each pose still, adds whole petals at milestones,
  // and lets the night scene darken in small steps without a moving current.
  const milestones = id === 'focus' ? 5 : 100
  const stillProgress = reduced && (id === 'focus' || id === 'wind-down')
    ? Math.floor((seconds - session.left) * milestones / seconds) / milestones
    : 0

  useLayoutEffect(() => {
    const surface = canvas.current
    const ctx = surface.getContext('2d', { alpha: false })
    if (!ctx) return
    grain.current ??= makeGrain(ctx)
    const stroke = trace?.current
    const animate = running && !reduced && mode !== 'trace'
    let frame
    let lastPaint = -Infinity

    function paint() {
      const remaining = running ? deadline - Date.now() : frozen ?? seconds * 1000
      const elapsed = Math.min(seconds, Math.max(0, seconds - remaining / 1000))
      // Ending Focus early leaves its petals where the user stopped.
      if (!(early && id === 'focus')) lastTime.current = reduced ? stillProgress * seconds : elapsed
      const time = reduced || mode === 'trace' ? 0 : lastTime.current
      const progress = lastTime.current / seconds
      ctx.save()
      ctx.scale(surface.width / 720, surface.height / 432)
      if (id === 'reset') {
        stroke.seconds = time
        drawPetalPath(ctx, time, mode, complete, stroke)
      } else if (id === 'focus') drawPetalOrbit(ctx, time, progress)
      else if (id === 'wind-down') drawDewdrop(ctx, time, progress)
      else drawMove(ctx, time, complete ? 'rest' : move, position)
      ctx.restore()

      ctx.save()
      ctx.globalCompositeOperation = 'soft-light'
      ctx.globalAlpha = .14
      ctx.fillStyle = grain.current
      ctx.fillRect(0, 0, surface.width, surface.height)
      ctx.restore()
    }

    function tick(now) {
      if (now - lastPaint >= 1000 / 30 - 1) {
        paint()
        lastPaint = now
      }
      frame = requestAnimationFrame(tick)
    }

    function sync() {
      cancelAnimationFrame(frame)
      if (document.hidden) return
      paint()
      if (animate) frame = requestAnimationFrame(tick)
    }

    // Manual tracing also works without a running animation loop.
    if (stroke && running && !animate) stroke.redraw = paint
    sync()
    document.addEventListener('visibilitychange', sync)
    return () => {
      if (stroke) stroke.redraw = null
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', sync)
    }
  }, [id, seconds, position, mode, move, trace, running, deadline, frozen, complete, early, reduced, stillProgress])

  return <canvas ref={canvas} className="tool-animation" width="900" height="540" aria-hidden="true" />
}
