import { useLayoutEffect, useRef, useState } from 'react'
import { nearestStep, PATH_STEPS, traceBetween, wrapStep } from '../../lib/petalPath.js'
import ActivityScene from './ActivityScene.jsx'
import { startStep } from './drawPetalPath.js'
import './reset-scene.css'

function stepAt(event, previous) {
  const bounds = event.currentTarget.getBoundingClientRect()
  const x = (event.clientX - bounds.left) * 720 / bounds.width
  const y = (event.clientY - bounds.top) * 432 / bounds.height
  return nearestStep(x, y, previous)
}

export default function ResetScene({ settings, session }) {
  const { running, complete } = session
  const { mode } = settings
  const [position, setPosition] = useState(startStep)
  // Ink lives only for this attempt. A pause keeps it, a replay starts fresh.
  const trace = useRef({ step: null, ink: new Set(), pointer: null, seconds: 0, releasedAt: null })

  useLayoutEffect(() => {
    const stroke = trace.current
    if (!running && stroke.pointer !== null) {
      stroke.pointer = null
      stroke.releasedAt = stroke.seconds
    }
  }, [running])

  function mark(next, previous) {
    const stroke = trace.current
    traceBetween(stroke.ink, previous, next)
    stroke.step = next
    stroke.releasedAt = stroke.pointer === null ? stroke.seconds : null
    setPosition(next)
    stroke.redraw?.()
  }

  function start(event) {
    if (!running || !event.isPrimary || event.button !== 0) return
    const next = stepAt(event, null)
    if (next === null) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const stroke = trace.current
    stroke.pointer = event.pointerId
    if (mode === 'follow') stroke.ink.clear()
    mark(next, null)
  }

  function draw(event) {
    const stroke = trace.current
    if (!running || stroke.pointer !== event.pointerId) return
    const next = stepAt(event, stroke.step)
    if (next !== null && next !== stroke.step) mark(next, stroke.step)
  }

  function release(event) {
    const stroke = trace.current
    if (stroke.pointer !== event.pointerId) return
    stroke.pointer = null
    stroke.releasedAt = stroke.seconds
    stroke.redraw?.()
  }

  function keyDown(event) {
    if (!running) return
    const next = {
      ArrowLeft: position - 10, ArrowDown: position - 10,
      ArrowRight: position + 10, ArrowUp: position + 10,
      Home: 0, End: PATH_STEPS - 1,
    }[event.key]
    if (next === undefined) return
    event.preventDefault()
    mark(wrapStep(next), position)
  }

  const scene = <ActivityScene settings={settings} session={session} trace={trace} />
  if (mode === 'notice' || complete) return scene
  return (
    <div
      className="reset-path"
      role="slider"
      aria-label="Trace the petals with your finger or the arrow keys"
      aria-valuemin={0}
      aria-valuemax={PATH_STEPS - 1}
      aria-valuenow={position}
      aria-valuetext={`Petal ${1 + Math.floor(position * 5 / PATH_STEPS)} of 5, ${Math.round(position / PATH_STEPS * 100)}% around the path`}
      aria-disabled={!running}
      tabIndex={running ? 0 : -1}
      onPointerDown={start}
      onPointerMove={draw}
      onPointerUp={release}
      onPointerCancel={release}
      onLostPointerCapture={release}
      onKeyDown={keyDown}
    >
      {scene}
    </div>
  )
}
