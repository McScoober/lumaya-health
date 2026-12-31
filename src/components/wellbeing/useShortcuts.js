import { useState } from 'react'
import { SHORTCUTS_KEY, parseShortcuts, toolSettings } from '../../lib/quickTools.js'

function readShortcuts() {
  try {
    return parseShortcuts(window.localStorage.getItem(SHORTCUTS_KEY))
  } catch {
    return []
  }
}

export default function useShortcuts() {
  const [shortcuts, setShortcuts] = useState(readShortcuts)
  const [message, setMessage] = useState('')

  function save(settings, remove) {
    const next = shortcuts.filter(item => item.id !== settings.id)
    if (!remove) next.unshift(toolSettings(settings.id, settings))
    try {
      window.localStorage.setItem(SHORTCUTS_KEY, JSON.stringify(next))
      setShortcuts(next)
      setMessage(remove ? 'Shortcut removed.' : 'Shortcut saved in Wellbeing.')
    } catch {
      setMessage('Couldn’t change shortcuts on this device.')
    }
  }

  return { shortcuts, save, message }
}
