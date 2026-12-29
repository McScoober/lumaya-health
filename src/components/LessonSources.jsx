import { useState } from 'react'
import { ArrowUpRight, BookOpenText } from '@phosphor-icons/react'
import { LESSONS } from '../content/learn/lessons.js'
import BottomSheet from './BottomSheet.jsx'

export default function LessonSources({ lesson }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <BookOpenText size={18} aria-hidden="true" /> Sources
      </button>
      {open && (
        <BottomSheet title="Lesson sources" onClose={() => setOpen(false)}>
          {(lesson ? [lesson] : Object.values(LESSONS)).map(item => (
            <section key={item.name} className="lesson-sources">
              <h3>{item.title}</h3>
              {item.sources.map(({ url, label }) => (
                <a key={url} href={url} target="_blank" rel="noopener noreferrer">
                  {label} <ArrowUpRight size={16} aria-hidden="true" />
                </a>
              ))}
            </section>
          ))}
        </BottomSheet>
      )}
    </>
  )
}
