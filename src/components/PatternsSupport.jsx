import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRight, ChatCircleText, ClipboardText, FileText, FirstAidKit, FloppyDisk, PencilSimple, Stethoscope } from '@phosphor-icons/react'
import { features } from '../config/features.js'
import { Badge, Button } from './ui.jsx'
import BottomSheet from './BottomSheet.jsx'
import InfoButton from './InfoButton.jsx'

export function PatternAlerts({ signals, onReview }) {
  return signals.map(signal => (
    <section className="pattern-alert" key={signal.id} aria-label={signal.label}>
      <div>
        <h3>{signal.category}</h3>
        {!signal.early && <Badge level={signal.displaySeverity === 'URGENT' ? 'Urgent' : 'Moderate'} />}
        <InfoButton title={`Why this appears · ${signal.category}`}>
          <p><strong>{signal.label}</strong></p>
          <p>{signal.basis}</p>
        </InfoButton>
      </div>
      <p>{signal.note}</p>
      <button type="button" id={`signal-review-${signal.id}`} onClick={() => onReview(signal)}>
        <PencilSimple size={16} weight="bold" aria-hidden="true" /> Review answers
      </button>
    </section>
  ))
}

function VisitSummary({ report, onBack, onClose }) {
  const navigate = useNavigate()
  const [copyStatus, setCopyStatus] = useState(null)
  useEffect(() => {
    if (copyStatus !== 'copied') return
    const timer = setTimeout(() => setCopyStatus(null), 3000)
    return () => clearTimeout(timer)
  }, [copyStatus])

  async function copyReport() {
    try {
      await navigator.clipboard.writeText(report)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

  return (
    <BottomSheet title="Visit summary" onBack={onBack} backLabel="Back to Get support" onClose={onClose}>
      {report
        ? <pre className="patterns-visit-report">{report}</pre>
        : <p className="cycle-note">Open the full summary to review what’s included.</p>}
      {copyStatus === 'error' && <p role="alert" className="cycle-note">Couldn’t copy. Select the text above to copy it.</p>}
      <div className="patterns-visit-actions">
        {report
          ? <Button type="button" block onClick={copyReport} aria-live="polite">
              {copyStatus === 'copied' ? 'Copied' : 'Copy visit summary'}
            </Button>
          : <Button type="button" block onClick={() => navigate('/route/summary/export')}>Open full summary</Button>}
        <Button type="button" variant="secondary" block onClick={() => navigate('/advisor')}>
          Show me what to say
        </Button>
      </div>
    </BottomSheet>
  )
}

export default function PatternsSupport({ guest, summaryDays, visitSummary }) {
  const [panel, setPanel] = useState(null)
  const navigate = useNavigate()
  const links = [
    [ClipboardText, `Review ${summaryDays}-day summary`, `/route/summary?range=${summaryDays}`],
    [ChatCircleText, 'Get ready for an appointment', '/route/talk'],
    ...(features.routeCare && features.routeWho ? [[Stethoscope, 'Find care in Ontario', '/route/care']] : []),
    ...(guest ? [[FloppyDisk, 'Save tracker', '/auth?next=/patterns&source=post-onboarding']] : []),
  ]
  return (
    <>
      <button type="button" className="patterns-support" aria-haspopup="dialog" onClick={() => setPanel('menu')}>
        <FirstAidKit size={22} weight="duotone" aria-hidden="true" />
        Get support <ArrowRight size={18} weight="bold" aria-hidden="true" />
      </button>
      {panel === 'menu' && (
        <BottomSheet title="Get support" onClose={() => setPanel(null)}>
          <div className="patterns-care-actions">
            <button type="button" id="patterns-export-doctor" aria-haspopup="dialog" onClick={() => setPanel('visit')}>
              <FileText size={20} weight="duotone" aria-hidden="true" />
              <span><strong>Visit summary</strong><small>View or copy for an appointment</small></span>
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </button>
            {links.map(([Icon, label, url]) => (
              <button type="button" key={url} onClick={() => navigate(url)}>
                <Icon size={20} weight="duotone" aria-hidden="true" />
                <span><strong>{label}</strong></span>
                <ArrowRight size={17} weight="bold" aria-hidden="true" />
              </button>
            ))}
          </div>
        </BottomSheet>
      )}
      {panel === 'visit' && (
        <VisitSummary report={visitSummary} onBack={() => setPanel('menu')} onClose={() => setPanel(null)} />
      )}
    </>
  )
}
