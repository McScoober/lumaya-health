// Bottom navigation for the ongoing app (post-onboarding).
import { useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { House, CalendarBlank, FlowerLotus, FirstAid, UserCircle } from '@phosphor-icons/react'
import { features } from '../config/features.js'

const TABS = [
  { to: '/home', label: 'Home', Icon: House },
  { to: '/patterns', label: 'My Body', Icon: CalendarBlank },
  ...(features.routeSummary ? [{ to: '/route', label: 'Support', Icon: FirstAid }] : []),
  { to: '/learn', label: 'Wellbeing', Icon: FlowerLotus },
  { to: '/me', label: 'Me', Icon: UserCircle },
]

function lensPosition(press, x) {
  const position = press.index + (x - press.center) / press.width
  return Math.max(0, Math.min(TABS.length - 1, position))
}

export default function TabBar() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const activeIndex = TABS.findIndex(tab => pathname.startsWith(tab.to))
  const press = useRef(null)
  const ignoreClick = useRef(false)
  const [preview, setPreview] = useState(null)

  function begin(event, index) {
    if (!event.isPrimary || event.button !== 0) return
    const button = event.currentTarget
    const { left, width } = button.getBoundingClientRect()
    button.setPointerCapture(event.pointerId)
    ignoreClick.current = false
    press.current = {
      id: event.pointerId, index, x: event.clientX, y: event.clientY,
      center: left + width / 2, width, dragging: false,
    }
    setPreview({ position: index, dragging: false })
  }

  function move(event) {
    const start = press.current
    if (start?.id !== event.pointerId) return
    const dx = Math.abs(event.clientX - start.x)
    if (!start.dragging && (dx < 6 || dx < Math.abs(event.clientY - start.y))) return
    start.dragging = true
    setPreview({ position: lensPosition(start, event.clientX), dragging: true })
  }

  function end(event) {
    const start = press.current
    if (start?.id !== event.pointerId) return
    press.current = null
    setPreview(null)
    const { left, right, top, bottom } = event.currentTarget.getBoundingClientRect()
    const inside = event.type === 'pointerup' && event.clientX >= left && event.clientX <= right
      && event.clientY >= top && event.clientY <= bottom
    // Pointer capture sends a click back to the original button after a drag.
    ignoreClick.current = start.dragging || !inside
    if (!inside || !start.dragging) return
    const index = Math.round(lensPosition(start, event.clientX))
    if (index !== activeIndex) navigate(TABS[index].to)
  }

  return (
    <nav className="tabbar" aria-label="Primary"
      data-pressing={preview !== null} data-dragging={preview?.dragging}
      style={{ '--tab-count': TABS.length, '--tab-index': preview?.position ?? activeIndex }}
      onPointerMove={move} onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end}>
      {TABS.map((t, index) => {
        const active = activeIndex === index
        const IconComponent = t.Icon
        return (
          <button
            key={t.to}
            type="button"
            className="tabbar__item"
            aria-current={active ? 'page' : undefined}
            onPointerDown={event => begin(event, index)}
            onClick={event => {
              if (!event.detail || !ignoreClick.current) navigate(t.to)
            }}
          >
            <IconComponent size={23} aria-hidden="true" />
            {t.label}
          </button>
        )
      })}
      {/* A clipped copy keeps the ink dark only where the moving lens covers it. */}
      {activeIndex >= 0 && (
        <span className="tabbar__lens" aria-hidden="true">
          <span className="tabbar__reflection">
            {TABS.map(({ to, label, Icon }) => (
              <span className="tabbar__item" key={to}><Icon size={23} weight="fill" />{label}</span>
            ))}
          </span>
        </span>
      )}
    </nav>
  )
}
