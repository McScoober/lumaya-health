import { useEffect, useRef, useState } from 'react'

// A quiet, locally generated wash of noise. The audio clock fades and stops
// the sound on its own even when the browser throttles the visible timer.
function makeSound(context, sound) {
  const waves = sound === 'waves'
  const buffer = context.createBuffer(1, context.sampleRate * 12, context.sampleRate)
  const samples = buffer.getChannelData(0)
  let low = 0
  let mid = 0
  for (let i = 0; i < samples.length; i++) {
    const noise = Math.random() * 2 - 1
    low += (noise - low) * .018
    mid += (noise - mid) * .19
    const phase = (i / samples.length) * Math.PI * 2
    const swell = .62 - .28 * Math.cos(phase * 2) + .1 * Math.sin(phase * 3)
    samples[i] = waves ? (low * 2.6 + mid * .32) * swell : low + mid * .5 + noise * .05
  }
  return buffer
}

export default function useAmbience(running) {
  const current = useRef(null)
  const [unavailable, setUnavailable] = useState(false)

  function stop() {
    const previous = current.current
    current.current = null
    previous?.close().catch(() => {})
  }

  useEffect(() => {
    if (!running) stop()
  }, [running])

  useEffect(() => {
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      stop()
    }
  }, [])

  async function play(sound, remainingMs, night) {
    stop()
    setUnavailable(false)
    if (!sound || sound === 'off' || remainingMs <= 0) return
    const deadline = Date.now() + remainingMs
    let context
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      context = new Audio()
      current.current = context
      await context.resume()
      if (current.current !== context) return
      const source = context.createBufferSource()
      source.buffer = makeSound(context, sound)
      source.loop = true
      const volume = context.createGain()
      source.connect(volume).connect(context.destination)
      const seconds = (deadline - Date.now()) / 1000
      if (seconds <= 0) return stop()
      const now = context.currentTime
      const fadeIn = Math.min(seconds / 2, .65)
      volume.gain.setValueAtTime(0, now)
      volume.gain.linearRampToValueAtTime(.12, now + fadeIn)
      volume.gain.setValueAtTime(.12, now + Math.max(fadeIn, seconds - (night ? 15 : 2)))
      volume.gain.linearRampToValueAtTime(0, now + seconds)
      source.start()
      source.stop(now + seconds)
      source.onended = () => { if (current.current === context) stop() }
    } catch {
      if (context && current.current !== context) return
      stop()
      setUnavailable(true)
    }
  }

  return { play, unavailable }
}
