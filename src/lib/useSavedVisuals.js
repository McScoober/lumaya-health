import { useState } from 'react'
import { GUIDE_SHEETS } from '../content/learn/visualGuides.js'
import { LESSONS } from '../content/learn/lessons.js'

const KEY = 'maisie.savedVisuals'
// Preserve the original unprefixed IDs for saved tools such as the sleep planner.
const lessonKey = topic => 'lesson:' + topic
const topics = Object.keys(LESSONS)
const visualIds = Object.keys(GUIDE_SHEETS)
const validIds = new Set([...visualIds, ...topics.map(lessonKey)])

function readSaved() {
  try {
    const ids = JSON.parse(localStorage.getItem(KEY) || '[]')
    return Array.isArray(ids) ? [...new Set(ids.filter(id => validIds.has(id)))] : []
  } catch {
    return []
  }
}

// Only explicit bookmarks persist. Times, notes and example selections stay in the view.
export default function useSavedVisuals() {
  const [saved, setSaved] = useState(readSaved)
  const [error, setError] = useState('')

  function toggle(id) {
    const next = saved.includes(id) ? saved.filter(item => item !== id) : [...saved, id]
    try {
      localStorage.setItem(KEY, JSON.stringify(next))
      setSaved(next)
      setError('')
    } catch {
      setError('Couldn’t update saved guides on this device.')
    }
  }

  return {
    saved: visualIds.filter(id => saved.includes(id)),
    savedLessons: topics.filter(id => saved.includes(lessonKey(id))),
    toggleLesson: topic => toggle(lessonKey(topic)),
    toggle,
    error,
  }
}
