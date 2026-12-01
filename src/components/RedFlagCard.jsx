import { useState } from 'react'
import { ChatCircleText, Heart, Info, Phone } from '@phosphor-icons/react'
import { useNavigate } from 'react-router-dom'

const CONTENT = {
  pain: {
    title: "Let's check in about your pain",
    body: 'You logged strong pain today. It may help to tell someone you trust, especially if the pain is hard to manage or worries you.',
    watch: 'Get help sooner if the pain is sudden, getting worse, or makes it hard to move or do your usual activities.',
  },
  bleeding: {
    title: "Let's check in about your flow",
    body: 'You logged bleeding that may be heavier than usual. It may help to tell someone you trust, especially if it continues or you feel unwell.',
    watch: 'Get help sooner if you feel faint or very weak, have trouble breathing, or the bleeding continues at this level.',
  },
  'bleeding-and-pain': {
    title: "Let's check in about how you feel",
    body: 'You logged heavier bleeding and strong pain today. It may help to tell someone you trust, especially if either one continues or you feel unwell.',
    watch: 'Get help sooner if you feel faint or very weak, have trouble breathing, or the pain is sudden or getting worse.',
  },
}

export default function RedFlagCard({ concern = 'pain', promptCare = false, onDismiss }) {
  const [showWatchFor, setShowWatchFor] = useState(false)
  const navigate = useNavigate()
  const content = CONTENT[concern] || CONTENT.pain

  return (
    <section className="physical-check-in" aria-labelledby="physical-check-in-title">
      <span className="physical-check-in__icon" aria-hidden="true">
        <Heart size={22} weight="duotone" />
      </span>
      <div>
        <h2 id="physical-check-in-title">{content.title}</h2>
        <p>{content.body}</p>

        {showWatchFor && (
          <div className="physical-check-in__watch" role="status">
            <Info size={18} weight="duotone" aria-hidden="true" />
            <div>
              <strong>What to watch for</strong>
              <span>{content.watch} If you are unsure what to do, you can call 811 for advice.</span>
              {promptCare && <span>Because of the other symptoms you logged, checking with someone now is a good idea.</span>}
              <a href="tel:811"><Phone size={16} weight="bold" /> Call 811</a>
            </div>
          </div>
        )}

        <div className="physical-check-in__actions">
          <button type="button" onClick={() => setShowWatchFor((current) => !current)} aria-expanded={showWatchFor}>
            {showWatchFor ? 'Hide what to watch for' : 'What should I watch for?'}
          </button>
          <button
            type="button"
            onClick={() => {
              onDismiss()
              navigate('/advisor')
            }}
          >
            <ChatCircleText size={17} weight="bold" /> Help me talk about it
          </button>
          <button type="button" className="physical-check-in__done" onClick={onDismiss}>Done</button>
        </div>
        <small>Maisie cannot tell what is causing this from a check-in.</small>
      </div>
    </section>
  )
}
