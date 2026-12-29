import { useState } from 'react'
import { Info, Question } from '@phosphor-icons/react'
import BottomSheet from './BottomSheet.jsx'

// Explanations open on tap or keyboard activation, including on touch screens.
export default function InfoButton({ title, children, help = false }) {
  const [open, setOpen] = useState(false)
  const Icon = help ? Question : Info
  return (
    <>
      <button type="button" className="info-button" aria-label={title} title={title}
        aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Icon size={23} weight="regular" aria-hidden="true" />
      </button>
      {open && (
        <BottomSheet title={title} onClose={() => setOpen(false)}>
          <div className="info-copy">{typeof children === 'function' ? children(() => setOpen(false)) : children}</div>
        </BottomSheet>
      )}
    </>
  )
}
