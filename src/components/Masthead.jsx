import { ArrowLeft } from '@phosphor-icons/react'

// Keep navigation and actions with the screen that owns them.
export default function Masthead({ eyebrow, title, intro, above, onBack, backLabel = 'Go back', right, overlap = false, children }) {
  return (
    <header className={`masthead${overlap ? ' masthead--overlap' : ''}`}>
      {above}
      <div className="masthead__bar">
        {onBack && (
          <button type="button" className="info-button" aria-label={backLabel} onClick={onBack}>
            <ArrowLeft size={21} aria-hidden="true" />
          </button>
        )}
        <div className="masthead__heading">
          {children ?? (
            <>
              {eyebrow && <p className="masthead__eyebrow">{eyebrow}</p>}
              <h1>{title}</h1>
              {intro && <p className="masthead__intro">{intro}</p>}
            </>
          )}
        </div>
        {right}
      </div>
    </header>
  )
}
