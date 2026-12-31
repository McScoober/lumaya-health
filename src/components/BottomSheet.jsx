import { useId, useLayoutEffect, useRef } from 'react'
import { CaretLeft, X } from '@phosphor-icons/react'

export default function BottomSheet({ title, eyebrow, onBack, backLabel, onClose, children, className = '' }) {
  const titleId = useId()
  const ref = useRef(null)
  useLayoutEffect(() => {
    const sheet = ref.current
    sheet.showModal()
    return () => sheet.close()
  }, [])

  return (
    <dialog className={`bottom-sheet ${className}`} ref={ref} aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); onClose() }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <div className="bottom-sheet__body">
        <header className="bottom-sheet__header">
          {onBack && (
            <button type="button" className="bottom-sheet__icon" aria-label={backLabel} onClick={onBack}>
              <CaretLeft size={18} weight="bold" aria-hidden="true" />
            </button>
          )}
          <div>
            {eyebrow && <p className="cycle-kicker">{eyebrow}</p>}
            <h2 id={titleId}>{title}</h2>
          </div>
          <button type="button" className="bottom-sheet__icon" aria-label="Close" onClick={onClose}>
            <X size={19} weight="bold" aria-hidden="true" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  )
}
