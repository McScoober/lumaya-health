import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import {
  ArrowRight,
  CalendarDots,
  CaretDown,
  CaretRight,
  ChatCircleText,
  Check,
  ClipboardText,
  Copy,
  DownloadSimple,
  FirstAid,
  Heartbeat,
  NotePencil,
  Phone,
  Plus,
  ShareNetwork,
  ShieldCheck,
  WarningCircle,
  Users,
  X,
} from '@phosphor-icons/react'
import { Button, TopBar } from '../components/ui.jsx'
import MaisieLogo from '../components/MaisieLogo.jsx'
import Masthead from '../components/Masthead.jsx'
import InfoButton from '../components/InfoButton.jsx'
import NativeDateField from '../components/NativeDateField.jsx'
import Appointment from './Appointment.jsx'
import CareDirectory from './CareDirectory.jsx'
import { features } from '../config/features.js'
import { buildRouteSummary, ROUTE_WINDOWS } from '../engine/routeSummary.js'
import { ruleValue } from '../engine/rules/config.js'
import SymptomOverview from './SymptomOverview.jsx'
import { buildPatternEvidence, PATTERN_OBSERVATION_META } from '../engine/patternInsights.js'
import { useStore } from '../state/store.jsx'
import { bleedingRows, buildPatternExport, patternExportText } from '../engine/patternExport.js'
import { ROUTE_CARE_REVIEW, URGENT_CARE_OPTIONS } from '../content/route/care.js'
import { healthBackgroundProgress, healthBackgroundValues } from '../lib/healthBackground.js'

const TALK_TABS = [
  { id: 'before', label: 'Prepare' },
  { id: 'room', label: 'At the visit' },
  { id: 'after', label: 'After' },
]

const QUESTION_OPTIONS = [
  'What could help explain this pattern?',
  'What should I keep tracking?',
  'What options could help with the symptoms?',
  'When should I follow up?',
]

function useRoutePreferences() {
  const { state, dispatch } = useStore()
  const preferences = {
    ...state.routePreferences,
    checklist: state.checklists.talkToDoctor,
  }
  function update(change) {
    const next = typeof change === 'function' ? change(preferences) : change
    if (next.checklist) {
      dispatch({ type: 'SET_CHECKLISTS', payload: { talkToDoctor: next.checklist } })
    }
    const { checklist, ...routeChange } = next
    if (Object.keys(routeChange).length) dispatch({ type: 'SET_ROUTE_PREFERENCES', payload: routeChange })
  }
  return [preferences, update]
}

const SUPPORT_ACTIONS = [
  { to: '/route/summary?view=symptoms', Icon: Heartbeat, title: 'Review my symptoms', caption: 'See what I logged and when', detail: 'Review symptoms and dates from your check-ins.' },
  { to: '/route/talk', Icon: NotePencil, title: 'Make a visit note', caption: 'Choose what to say or show', detail: 'Get ready for an appointment with a note to read or show at your visit.' },
]

function SupportCareCard() {
  return (
    <section className="support-care" aria-label="Ontario care">
      <Link className="support-care__guide" to="/route/care">
        <strong>Find care <br />in Ontario</strong>
        <span>Clinics, doctors and youth services</span>
        <span className="support-care__cta">See guides <ArrowRight size={18} weight="bold" aria-hidden="true" /></span>
      </Link>
      <div className="support-care__nurse">
        <div className="support-care__heading">
          <strong>Talk to a nurse</strong>
          <small>Health811 · Free, 24/7</small>
        </div>
        <div className="support-care__links">
          <a href="tel:811"><Phone size={19} aria-hidden="true" /> Call 811</a>
          <a href="https://health811.ontario.ca/static/guest/chat-online" target="_blank" rel="noreferrer" aria-label="Chat online with Health811 (opens in a new tab)">
            <ChatCircleText size={19} aria-hidden="true" /> Chat online
          </a>
        </div>
      </div>
    </section>
  )
}

export function RouteHome() {
  if (!features.routeSummary) return <Navigate to="/home" replace />
  const careReady = features.routeCare && features.routeWho
  const urgentReady = features.routeCareReviewed && ROUTE_CARE_REVIEW.clinicalReview === 'complete' && ROUTE_CARE_REVIEW.legalReview === 'complete'
  return (
    <div className="screen screen--pad-bottom screen--branded route-screen">
      <Masthead
        title="Support"
        right={
          <InfoButton help title="How Support works">
            {SUPPORT_ACTIONS.map(({ to, title, detail }) => (
              <div key={to}><h3>{title}</h3><p>{detail}</p></div>
            ))}
            {careReady && <div><h3>Find care in Ontario</h3><p>Compare care options or contact a nurse through Health811. Maisie doesn’t book appointments.</p></div>}
          </InfoButton>
        }
      />
      <div className="support-actions">
        {SUPPORT_ACTIONS.map(({ to, Icon, title, caption }) => (
          <Link key={to} to={to}>
            <span className="support-actions__icon" aria-hidden="true"><Icon size={32} weight="duotone" /></span>
            <span className="support-actions__copy"><strong>{title}</strong><small>{caption}</small></span>
            <CaretRight size={17} weight="bold" aria-hidden="true" />
          </Link>
        ))}
      </div>
      {careReady && <SupportCareCard />}
      {urgentReady && <Link className="route-urgent-link" to="/route/care/urgent"><FirstAid size={18} /> Need care now?</Link>}
      <p className="route-disclaimer">Maisie can’t diagnose conditions or replace medical care.</p>
    </div>
  )
}

function SummarySection({ id, title, children }) {
  return (
    <section id={id} className="route-section">
      <h2>{title}</h2>
      {children}
    </section>
  )
}

function Metric({ label, value, detail }) {
  return (
    <div className="route-metric">
      <div><strong>{label}</strong>{detail && <span>{detail}</span>}</div>
      <b>{value}</b>
    </div>
  )
}

function BleedingMetrics({ details }) {
  return bleedingRows(details).map(row => <Metric key={row.label} {...row} />)
}

function SummaryAccordion({ id, title, summary, open, onToggle, children }) {
  return (
    <section id={id} className={`route-summary-accordion ${open ? 'is-open' : ''}`}>
      <button type="button" aria-expanded={open} aria-controls={`${id}-content`} onClick={onToggle}>
        <span>
          <strong>{title}</strong>
          <small>{summary}</small>
        </span>
        <CaretDown size={19} weight="bold" aria-hidden="true" />
      </button>
      {open && <div id={`${id}-content`} className="route-summary-accordion__content">{children}</div>}
    </section>
  )
}

export function RouteSummary() {
  const [params] = useSearchParams()
  if (!features.routeSummary) return <Navigate to="/home" replace />
  return params.get('view') === 'symptoms' ? <SymptomOverview /> : <PatternSummary />
}

function PatternSummary() {
  const { state, dispatch } = useStore()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const windowKey = ROUTE_WINDOWS[searchParams.get('range')] ? searchParams.get('range') : '90'
  const focusId = searchParams.get('focus')
  const focusMeta = PATTERN_OBSERVATION_META[focusId] || null
  const summary = useMemo(() => buildRouteSummary({
    dailyLogs: state.dailyLogs,
    periodLogs: state.periodLogs,
    result: state.result,
    window: windowKey,
  }), [state.dailyLogs, state.periodLogs, state.result, windowKey])
  const focusedEvidence = useMemo(() => {
    if (!focusMeta) return null
    const days = ROUTE_WINDOWS[windowKey].days || Math.max(ruleValue('observations.windowDays'), summary.windowDays)
    return buildPatternEvidence(state.dailyLogs, state.periodLogs, new Date(), days).recurring.find((item) => item.id === focusId) || null
  }, [focusId, focusMeta, state.dailyLogs, state.periodLogs, summary.windowDays, windowKey])
  const selectedObservationIds = state.routePreferences?.selectedObservations || []
  const selectedObservations = selectedObservationIds.map((id) => ({ id, ...PATTERN_OBSERVATION_META[id] })).filter((item) => item.title)
  const [openSections, setOpenSections] = useState(() => new Set(focusMeta?.focusSection ? [focusMeta.focusSection] : []))
  const visitItems = [
    ...summary.flags.map((flag) => ({
      id: `flag-${flag.id}`,
      label: 'Worth discussing',
      title: flag.title,
      note: flag.note,
      tone: 'flag',
    })),
    ...(focusMeta ? [{
      id: `focus-${focusId}`,
      observationId: focusId,
      label: selectedObservationIds.includes(focusId) ? 'Reviewing · Added by you' : 'Reviewing',
      title: focusMeta.title,
      note: focusedEvidence?.body || 'This observation is no longer repeated in this time range, but you can still review the related entries.',
      tone: 'focus',
      removable: selectedObservationIds.includes(focusId),
    }] : []),
    ...selectedObservations.filter((item) => item.id !== focusId).map((item) => ({
      id: `selected-${item.id}`,
      observationId: item.id,
      label: 'Added by you',
      title: item.title,
      note: 'Included in your visit preparation.',
      tone: 'selected',
      removable: true,
    })),
  ]

  useEffect(() => {
    if (!focusMeta) return
    setOpenSections((current) => new Set([...current, focusMeta.focusSection]))
    const timer = window.setTimeout(() => document.getElementById(`route-summary-${focusMeta.focusSection}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 180)
    return () => window.clearTimeout(timer)
  }, [focusMeta])

  function removeSelectedObservation(id) {
    dispatch({
      type: 'SET_ROUTE_PREFERENCES',
      payload: { selectedObservations: selectedObservationIds.filter((item) => item !== id) },
    })
  }

  function toggleSection(id) {
    setOpenSections((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const hasCheckins = Object.keys(state.dailyLogs).length > 0
  return (
    <div className="screen screen--pad-bottom route-screen">
      <TopBar title="Pattern summary" />
      {hasCheckins && <div className="route-segments" role="group" aria-label="Summary time range">
        {Object.entries(ROUTE_WINDOWS).map(([key, item]) => (
          <button key={key} type="button" aria-pressed={windowKey === key} onClick={() => {
            const next = new URLSearchParams(searchParams)
            next.set('range', key)
            setSearchParams(next)
          }}>{item.label}</button>
        ))}
      </div>}
      {summary.stage !== 'building' && <p className="route-summary-basis">
        <CalendarDots size={17} weight="duotone" aria-hidden="true" />
        <span>Based on <strong>{summary.loggedDays} logged {summary.loggedDays === 1 ? 'day' : 'days'} in this view</strong> · {summary.completedCycles} completed {summary.completedCycles === 1 ? 'cycle' : 'cycles'} recorded</span>
      </p>}

      {summary.stage === 'building' ? (
        <section className="support-summary-empty">
          <p>{hasCheckins
            ? `Your summary needs ${summary.daysUntilMetrics} more ${summary.daysUntilMetrics === 1 ? 'day' : 'days'} of check-ins in this range.`
            : `Check in on ${summary.daysUntilMetrics} different days to see your summary here.`}</p>
          <Link to="/log">Add a check-in <ArrowRight size={16} aria-hidden="true" /></Link>
        </section>
      ) : (
        <>
          <section className={`route-visit-overview ${visitItems.length ? '' : 'route-visit-overview--empty'}`} aria-labelledby="route-visit-overview-title">
            <p className="eyebrow">For your visit</p>
            <h2 id="route-visit-overview-title">{visitItems.length ? 'What to review' : 'Bring what matters to you'}</h2>
            {visitItems.length ? (
              <div className="route-visit-overview__items">
                {visitItems.map((item) => (
                  <div key={item.id} className={`route-visit-item route-visit-item--${item.tone}`}>
                    <span>
                      <small>{item.label}</small>
                      <strong>{item.title}</strong>
                      <p>{item.note}</p>
                    </span>
                    {item.removable && (
                      <button type="button" onClick={() => removeSelectedObservation(item.observationId)} aria-label={`Remove ${item.title} from visit preparation`}>
                        <X size={16} weight="bold" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            ) : <p>No discussion item has been identified from this view. You can still prepare anything that concerns you.</p>}
            {summary.stage === 'descriptive' && (
              <p className="route-visit-overview__status"><ShieldCheck size={17} weight="duotone" /> Pattern checks begin after two completed cycles.</p>
            )}
            <Link className="route-visit-overview__action" to={focusId ? `/route/talk?focus=${encodeURIComponent(focusId)}` : '/route/talk'}>
              <ChatCircleText size={19} weight="duotone" />
              <span>Prepare what to say</span>
              <ArrowRight size={17} weight="bold" />
            </Link>
          </section>

          <section className="route-summary-snapshot" aria-labelledby="route-summary-snapshot-title">
            <div className="route-summary-snapshot__heading">
              <h2 id="route-summary-snapshot-title">{windowKey === 'all' ? 'All-time snapshot' : `${summary.windowLabel.replace(' days', '')}-day snapshot`}</h2>
              <span>{summary.loggedDays} days logged</span>
            </div>
            <div className="route-summary-snapshot__stats">
              <div><strong>{summary.metrics.bleedingDays || 'None'}</strong><span>Bleeding days</span></div>
              <div><strong>{summary.metrics.worstPain === null ? '—' : `${summary.metrics.worstPain}/10`}</strong><span>Highest pain</span></div>
              <div><strong>{summary.metrics.impactDays || 'None'}</strong><span>Days affected</span></div>
            </div>
          </section>

          <div className="route-summary-details__heading"><h2>Details</h2></div>
          <SummaryAccordion
            id="route-summary-cycles"
            title="Cycles"
            summary={summary.metrics.averageCycleDays ? `${summary.completedCycles} completed · ${summary.metrics.averageCycleDays}-day average` : `${summary.completedCycles} completed · Still collecting`}
            open={openSections.has('cycles')}
            onToggle={() => toggleSection('cycles')}
          >
            {summary.cycles.length ? summary.cycles.map((cycle) => (
              <Metric key={cycle.start} label={new Date(`${cycle.start}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} value={`${cycle.cycleDays} days`} detail={`${cycle.periodDays} bleeding ${cycle.periodDays === 1 ? 'day' : 'days'} logged`} />
            )) : <p className="route-empty">Not enough completed cycle dates in this view.</p>}
          </SummaryAccordion>
          <SummaryAccordion
            id="route-summary-bleeding"
            title="Bleeding details"
            summary={summary.metrics.bleedingDetails.loggedDays
              ? `${summary.metrics.bleedingDetails.loggedDays} ${summary.metrics.bleedingDetails.loggedDays === 1 ? 'day' : 'days'} with details · ${summary.metrics.bleedingDays} bleeding ${summary.metrics.bleedingDays === 1 ? 'day' : 'days'}`
              : summary.metrics.bleedingDays ? `${summary.metrics.bleedingDays} bleeding ${summary.metrics.bleedingDays === 1 ? 'day' : 'days'} · Details not logged` : 'No bleeding details logged'}
            open={openSections.has('bleeding')}
            onToggle={() => toggleSection('bleeding')}
          >
            <BleedingMetrics details={summary.metrics.bleedingDetails} />
          </SummaryAccordion>
          <SummaryAccordion
            id="route-summary-pain"
            title="Pain"
            summary={summary.metrics.worstPain === null ? 'No pain logged' : `Highest ${summary.metrics.worstPain}/10 · ${summary.metrics.painLogCount} ${summary.metrics.painLogCount === 1 ? 'entry' : 'entries'}`}
            open={openSections.has('pain')}
            onToggle={() => toggleSection('pain')}
          >
            <Metric label="Pain entries" value={summary.metrics.painLogCount || 'None logged'} />
            <Metric label="Highest logged" value={summary.metrics.worstPain === null ? 'Not logged' : `${summary.metrics.worstPain}/10`} />
            <Metric label="Severe pain days" value={summary.metrics.highPainDays || 'None logged'} />
          </SummaryAccordion>
          <SummaryAccordion
            id="route-summary-impact"
            title="Daily impact"
            summary={summary.metrics.impactDays ? `${summary.metrics.impactDays} ${summary.metrics.impactDays === 1 ? 'day' : 'days'} affected` : 'No impact logged'}
            open={openSections.has('impact')}
            onToggle={() => toggleSection('impact')}
          >
            {summary.metrics.impacts.length ? summary.metrics.impacts.map((item) => <Metric key={item.name} label={item.name} value={`${item.count} ${item.count === 1 ? 'day' : 'days'}`} />) : <p className="route-empty">No daily impact was logged in this view.</p>}
          </SummaryAccordion>
          <SummaryAccordion
            id="route-summary-mood"
            title="Mood"
            summary={summary.metrics.averageMood === null ? 'Still collecting' : `${summary.metrics.moodLogCount} ${summary.metrics.moodLogCount === 1 ? 'entry' : 'entries'} · ${summary.metrics.averageMood}/5 average`}
            open={openSections.has('mood')}
            onToggle={() => toggleSection('mood')}
          >
            <Metric label="Mood entries" value={summary.metrics.moodLogCount || 'None logged'} />
            <Metric label="Average" value={summary.metrics.averageMood === null ? 'Not enough data' : `${summary.metrics.averageMood}/5`} />
            <Metric label="Timing across cycles" value={summary.metrics.moodPattern.comparedCycles ? `${summary.metrics.moodPattern.comparedCycles} compared` : 'Still collecting'} detail={summary.metrics.moodPattern.summary} />
          </SummaryAccordion>
          <SummaryAccordion
            id="route-summary-symptoms"
            title="Symptoms by area"
            summary={summary.metrics.symptomClusters.length ? `${summary.metrics.symptomClusters.length} ${summary.metrics.symptomClusters.length === 1 ? 'area' : 'areas'} logged` : 'No symptoms logged'}
            open={openSections.has('symptoms')}
            onToggle={() => toggleSection('symptoms')}
          >
            {summary.metrics.symptomClusters.length ? summary.metrics.symptomClusters.map((cluster) => (
              <div className="route-cluster-summary" key={cluster.id}>
                <h3>{cluster.label}</h3>
                {cluster.symptoms.map((item) => <Metric key={item.name} label={item.name} value={`${item.count} ${item.count === 1 ? 'day' : 'days'}`} />)}
              </div>
            )) : <p className="route-empty">No symptoms were logged in this view.</p>}
          </SummaryAccordion>
          <Button block variant="secondary" className="route-summary-export" onClick={() => navigate(`/route/summary/export?range=${windowKey}`)}><DownloadSimple size={18} /> Export or share</Button>
        </>
      )}
      {summary.stage !== 'building' && <p className="route-disclaimer">This summary reflects only what was entered in Maisie. Missing entries do not mean that a symptom was absent.</p>}
    </div>
  )
}

function ExportPreview({ report }) {
  return (
    <article className="route-print-sheet">
      <MaisieLogo variant="wordmark" width={170} style={{ marginBottom: 14 }} />
      <h1>Pattern summary</h1>
      {report.name && <p className="route-print-name">Prepared for {report.name}</p>}
      <p><strong>{report.range}</strong>{report.overview && ` · ${report.overview}`}</p>
      {report.sections.map(({ title, rows, groups, paragraphs }) => (
        <SummarySection key={title} title={title}>
          {rows?.map(row => <Metric key={row.label} {...row} />)}
          {groups?.map(group => (
            <div className="route-cluster-summary" key={group.title}>
              <h3>{group.title}</h3>
              {group.rows.map(row => <Metric key={row.label} {...row} />)}
            </div>
          ))}
          {paragraphs && <div className="route-print-observations">
            {paragraphs.map(text => <p key={text}>{text}</p>)}
          </div>}
        </SummarySection>
      ))}
      <p className="route-disclaimer">{report.disclaimer}</p>
    </article>
  )
}

export function RouteExport() {
  if (!features.routeSummary) return <Navigate to="/home" replace />
  const { state } = useStore()
  const [searchParams] = useSearchParams()
  const windowKey = ROUTE_WINDOWS[searchParams.get('range')] ? searchParams.get('range') : '90'
  const summary = useMemo(() => buildRouteSummary({ dailyLogs: state.dailyLogs, periodLogs: state.periodLogs, result: state.result, window: windowKey }), [state.dailyLogs, state.periodLogs, state.result, windowKey])
  const [preferences, updatePreferences] = useRoutePreferences()
  const [showPrivacy, setShowPrivacy] = useState(false)
  const [copied, setCopied] = useState(false)
  const [exportError, setExportError] = useState('')
  const [includeNote, setIncludeNote] = useState(false)
  const report = buildPatternExport(summary, state.identity, preferences, includeNote)
  const text = patternExportText(report)

  useEffect(() => {
    setCopied(false)
    setExportError('')
  }, [text])

  function confirmExport(callback) {
    if (!report) return
    setExportError('')
    if (!preferences.privacyWarningSeen) {
      setShowPrivacy(true)
      return
    }
    callback()
  }
  function markExported() {
    updatePreferences({ lastExportedAt: new Date().toISOString() })
  }
  function printSummary() {
    markExported()
    window.print()
  }
  async function shareSummary() {
    if (!navigator.share) return copySummary()
    try {
      await navigator.share({ title: 'Maisie Health pattern summary', text })
      markExported()
    } catch (error) {
      if (error.name !== 'AbortError') setExportError('Couldn’t share. Try copying the text instead.')
    }
  }
  async function copySummary() {
    try {
      await navigator.clipboard.writeText(text)
    } catch {
      setExportError('Couldn’t copy. Select the text in the preview instead.')
      return
    }
    markExported()
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="screen screen--pad-bottom route-screen route-export">
      <TopBar title="Export summary" />
      <div className="route-export-controls">
        <fieldset>
          <legend>Include</legend>
          {Object.entries({ overview: 'Overview', cycles: 'Cycles', bleeding: 'Bleeding details', pain: 'Pain', impact: 'Daily impact', mood: 'Mood', symptoms: 'Symptoms' }).map(([key, label]) => (
            <label key={key}><span>{label}</span><input type="checkbox" checked={preferences.exportSections[key] === true} onChange={(event) => updatePreferences({ exportSections: { ...preferences.exportSections, [key]: event.target.checked } })} /></label>
          ))}
          <label><span>Personal note</span><input type="checkbox" checked={includeNote} onChange={event => setIncludeNote(event.target.checked)} /></label>
        </fieldset>
        <fieldset>
          <legend>Name on summary</legend>
          <div className="route-segments">
            {[['first', 'First name'], ['initials', 'Initial'], ['none', 'None']].map(([key, label]) => <button key={key} type="button" aria-pressed={preferences.nameMode === key} onClick={() => updatePreferences({ nameMode: key })}>{label}</button>)}
          </div>
        </fieldset>
        {includeNote && (
          <label className="route-note">
            <span>Personal note <small>{preferences.personalNote.length}/280</small></span>
            <textarea maxLength={280} value={preferences.personalNote} onChange={(event) => updatePreferences({ personalNote: event.target.value })} placeholder="Anything you want the clinician to know first" />
          </label>
        )}
      </div>

      {report ? <ExportPreview report={report} /> : <p role="status" className="route-empty">Choose what to include above.</p>}

      <div className="route-export-actions">
        <Button disabled={!report} onClick={() => confirmExport(printSummary)}><DownloadSimple size={18} /> Save PDF</Button>
        <Button disabled={!report} variant="secondary" onClick={() => confirmExport(shareSummary)}><ShareNetwork size={18} /> Share</Button>
        <Button disabled={!report} variant="secondary" onClick={() => confirmExport(copySummary)}>{copied ? <Check size={18} /> : <Copy size={18} />} {copied ? 'Copied' : 'Copy text'}</Button>
      </div>
      {exportError && <p role="alert">{exportError}</p>}
      {preferences.lastExportedAt && <p className="route-last-export">Last exported {new Date(preferences.lastExportedAt).toLocaleDateString()}</p>}

      {showPrivacy && (
        <div className="route-modal-backdrop" role="presentation" onClick={() => setShowPrivacy(false)}>
          <div className="route-modal" role="dialog" aria-modal="true" aria-labelledby="privacy-title" onClick={(event) => event.stopPropagation()}>
            <ShieldCheck size={28} weight="duotone" />
            <h2 id="privacy-title">Before you share</h2>
            <p>This summary can include private health information. Check who can see it and where it will be saved.</p>
            <Button block onClick={() => { updatePreferences({ privacyWarningSeen: true }); setShowPrivacy(false) }}>I understand</Button>
            <button className="route-text-button" type="button" onClick={() => setShowPrivacy(false)}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  )
}

function VisitPrepRow({ to, onClick, Icon, title, status, complete = false, expanded = false }) {
  const className = `route-prep-task ${complete ? 'is-complete' : ''}`
  const content = (
    <>
      <span className="route-prep-task__icon" aria-hidden="true"><Icon size={20} weight="duotone" /></span>
      <span className="route-prep-task__copy"><strong>{title}</strong><small>{status}</small></span>
      {onClick
        ? <CaretDown className={expanded ? 'is-expanded' : ''} size={18} weight="bold" aria-hidden="true" />
        : <ArrowRight size={18} weight="bold" aria-hidden="true" />}
    </>
  )
  if (to) return <Link className={className} to={to} state={to === '/me/health-background' ? { from: 'route' } : undefined}>{content}</Link>
  return <button className={className} type="button" onClick={onClick} aria-expanded={expanded}>{content}</button>
}

function VisitNotesField({ label, value, placeholder, onChange }) {
  return (
    <label className="route-visit-field">
      <span>{label}</span>
      <textarea maxLength={1000} value={value || ''} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />
    </label>
  )
}

export function RouteTalk() {
  const { state } = useStore()
  const [params] = useSearchParams()
  const { pendingTopic, setPendingTopic } = useOutletContext()
  const [fromLog] = useState(pendingTopic)
  useEffect(() => { setPendingTopic(null) }, [setPendingTopic])
  if (!features.routeSummary) return <Navigate to="/home" replace />
  const focus = params.get('focus')
  const focusId = Object.hasOwn(PATTERN_OBSERVATION_META, focus) ? focus : null
  return (
    <Appointment
      key={JSON.stringify([state.accountId, focusId])}
      fromLog={focusId ? null : fromLog}
      focusId={focusId}
      dailyLogs={state.dailyLogs}
      periodLogs={state.periodLogs}
      renderTools={(onBack) => <VisitTools focusId={focusId} onBack={onBack} />}
    />
  )
}

function VisitTools({ focusId, onBack }) {
  const { state, dispatch } = useStore()
  const [preferences, updatePreferences] = useRoutePreferences()
  const [activeTab, setActiveTab] = useState('before')
  const [copyStatus, setCopyStatus] = useState('')
  const [questionsOpen, setQuestionsOpen] = useState(false)
  const [medicinesOpen, setMedicinesOpen] = useState(false)
  const [supportOpen, setSupportOpen] = useState(false)
  const [medicineDraft, setMedicineDraft] = useState(() => (state.history.medications || []).map((item) => typeof item === 'string' ? item : item?.name || '').filter(Boolean).join('\n'))
  const screenRef = useRef(null)
  const selectedObservationIds = preferences.selectedObservations || []
  const visitObservationIds = [...new Set([focusId, ...selectedObservationIds].filter(Boolean))]
  const focusedObservation = PATTERN_OBSERVATION_META[focusId || selectedObservationIds[0]]
  const script = focusedObservation?.visitScript || 'I’ve noticed a change in how I feel. Can we talk about what might be going on and what I can do next?'
  const backgroundProgress = healthBackgroundProgress(healthBackgroundValues(state.answers, state.history))
  const routeSummary = useMemo(() => buildRouteSummary({
    dailyLogs: state.dailyLogs,
    periodLogs: state.periodLogs,
    result: state.result,
    window: '90',
  }), [state.dailyLogs, state.periodLogs, state.result])
  const medicines = (state.history.medications || []).map((item) => typeof item === 'string' ? item : item?.name || '').filter(Boolean)
  const supportLabels = { yes: 'Bringing someone', no: 'Going on your own', unsure: 'Still deciding' }
  const visitNotes = preferences.visitNotes || {}

  useEffect(() => {
    if (!copyStatus) return
    const timeout = window.setTimeout(() => setCopyStatus(''), 2400)
    return () => window.clearTimeout(timeout)
  }, [copyStatus])

  useEffect(() => {
    screenRef.current?.scrollTo({ top: 0 })
  }, [activeTab])

  function toggleQuestion(question) {
    const selected = preferences.selectedQuestions.includes(question)
    updatePreferences({ selectedQuestions: selected ? preferences.selectedQuestions.filter((item) => item !== question) : [...preferences.selectedQuestions, question] })
  }
  function saveMedicines() {
    const next = medicineDraft.split(/\n+/).map((item) => item.trim()).filter(Boolean).slice(0, 20)
    dispatch({ type: 'SET_HISTORY', payload: { medications: next } })
    setMedicinesOpen(false)
  }
  function updateVisitNote(key, value) {
    updatePreferences({ visitNotes: { ...visitNotes, [key]: value } })
  }
  async function copyScript() {
    try {
      await navigator.clipboard.writeText(script)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('error')
    }
  }

  return (
    <div ref={screenRef} className="screen screen--pad-bottom route-screen visit-screen">
      <TopBar title="Visit tools" onBack={onBack} />
      <div className="route-segments" role="group" aria-label="Visit timing">
        {TALK_TABS.map((item) => <button key={item.id} type="button" aria-pressed={activeTab === item.id} onClick={() => setActiveTab(item.id)}>{item.label}</button>)}
      </div>

      <section className="route-talk-panel">
        {activeTab !== 'after' && (
          <section className="visit-starter">
            <h1>A way to start</h1>
            <blockquote>“{script}”</blockquote>
            <button className="route-copy-button" type="button" onClick={copyScript} aria-live="polite">
              {copyStatus === 'copied' ? <><Check size={18} /> Copied</> : <><Copy size={18} /> Copy</>}
            </button>
            {copyStatus === 'error' && <p role="alert">Select the words above to copy them.</p>}
          </section>
        )}

        {activeTab === 'before' && (
          <>
            <div className="route-prep-tasks">
              <VisitPrepRow Icon={ChatCircleText} title="Questions to ask" status={preferences.selectedQuestions.length ? `${preferences.selectedQuestions.length} selected` : 'Choose any that fit'} complete={preferences.selectedQuestions.length > 0} expanded={questionsOpen} onClick={() => setQuestionsOpen((value) => !value)} />
              {questionsOpen && <div className="route-prep-editor"><div className="route-question-list">{QUESTION_OPTIONS.map((question) => <button key={question} type="button" aria-pressed={preferences.selectedQuestions.includes(question)} onClick={() => toggleQuestion(question)}>{question}</button>)}</div></div>}
            </div>
            <details className="visit-extras">
              <summary>More visit details <CaretDown size={17} weight="bold" aria-hidden="true" /></summary>
              <div className="route-main-concern">
                <span><small>Main concern</small><strong>{focusedObservation?.title || 'Choose a topic from My Body'}</strong></span>
                <Link to="/patterns?tab=signals">{focusedObservation ? 'Change' : 'Choose'}</Link>
              </div>
              <div className="route-prep-tasks">
                <VisitPrepRow to="/route/summary" Icon={ClipboardText} title="Pattern summary" status={routeSummary.loggedDays ? `${routeSummary.loggedDays} logged ${routeSummary.loggedDays === 1 ? 'day' : 'days'}` : 'No check-ins yet'} complete={routeSummary.loggedDays > 0} />
                <VisitPrepRow to="/me/health-background" Icon={ShieldCheck} title="Health background" status={backgroundProgress.complete ? 'Ready to review' : 'Review or add details'} complete={backgroundProgress.complete} />
                <VisitPrepRow Icon={NotePencil} title="Medicines and treatments" status={medicines.length ? `${medicines.length} added` : 'Add what you have already tried'} complete={medicines.length > 0} expanded={medicinesOpen} onClick={() => setMedicinesOpen((value) => !value)} />
                {medicinesOpen && <div className="route-prep-editor"><label className="route-visit-field"><span>One item per line</span><textarea maxLength={600} value={medicineDraft} placeholder={'Ibuprofen\nHeating pad'} onChange={(event) => setMedicineDraft(event.target.value)} /></label><Button block onClick={saveMedicines}>Save medicines</Button></div>}
                <VisitPrepRow Icon={Users} title="Support person" status={supportLabels[preferences.supportChoice] || 'Choose who’s coming with you'} complete={Boolean(preferences.supportChoice)} expanded={supportOpen} onClick={() => setSupportOpen((value) => !value)} />
                {supportOpen && <div className="route-prep-editor route-support-options">{[['yes', 'Someone will join me'], ['no', 'I will go on my own'], ['unsure', 'I am still deciding']].map(([value, label]) => <button key={value} type="button" aria-pressed={preferences.supportChoice === value} onClick={() => { updatePreferences({ supportChoice: value }); setSupportOpen(false) }}>{label}</button>)}</div>}
              </div>
            </details>
            <button type="button" className="btn btn--primary btn--block visit-preview" onClick={() => setActiveTab('room')}>
              Open appointment view <ArrowRight size={18} weight="bold" aria-hidden="true" />
            </button>
          </>
        )}

        {activeTab === 'room' && (
          <div className="route-appointment-mode">
            {visitObservationIds.length > 0 && <section><h2>What you want to discuss</h2><ul className="route-appointment-list">{visitObservationIds.map((id) => PATTERN_OBSERVATION_META[id] && <li key={id}>{PATTERN_OBSERVATION_META[id].title}</li>)}</ul></section>}
            {preferences.selectedQuestions.length > 0 && <section><h2>Your questions</h2><ol className="route-appointment-list">{preferences.selectedQuestions.map((question) => <li key={question}>{question}</li>)}</ol></section>}
            {medicines.length > 0 && <section><h2>What you have tried</h2><ul className="route-appointment-list">{medicines.map((item) => <li key={item}>{item}</li>)}</ul></section>}
            <VisitNotesField label="Notes from the conversation" value={visitNotes.room} placeholder="Write down anything you want to remember" onChange={(value) => updateVisitNote('room', value)} />
            <Link className="route-dismissed-link" to="/route/talk/dismissed">If you feel dismissed <ArrowRight size={17} /></Link>
          </div>
        )}

        {activeTab === 'after' && (
          <div className="route-after-visit">
            <h1>Next steps</h1>
            <VisitNotesField label="The plan" value={visitNotes.plan} placeholder="What did the clinician recommend?" onChange={(value) => updateVisitNote('plan', value)} />
            <VisitNotesField label="Tests, referrals, or medicine changes" value={visitNotes.tests} placeholder="Add anything that needs to happen next" onChange={(value) => updateVisitNote('tests', value)} />
            <label className="route-visit-field"><span>Follow-up date</span><NativeDateField id="route-follow-up-date" label="Follow-up date" value={visitNotes.followUpDate || ''} onChange={(event) => updateVisitNote('followUpDate', event.target.value)} /></label>
            <VisitNotesField label="Questions for next time" value={visitNotes.remainingQuestions} placeholder="Save anything you still want to ask" onChange={(value) => updateVisitNote('remainingQuestions', value)} />
            <Link className="route-appointment-preview" to="/route/summary"><span>Review your pattern summary</span><ArrowRight size={18} weight="bold" /></Link>
          </div>
        )}
      </section>

      <p className="route-disclaimer">These prompts help you prepare for a conversation. They are not medical advice.</p>
    </div>
  )
}

export function RouteDismissed() {
  if (!features.routeSummary) return <Navigate to="/home" replace />
  return (
    <div className="screen screen--pad-bottom route-screen">
      <TopBar title="If you feel dismissed" />
      <header className="route-intro route-intro--compact"><h1>You deserve to be heard.</h1><p>You can slow the conversation down and ask for a clearer next step.</p></header>
      <div className="route-guidance-list">
        <section><strong>Be specific</strong><p>Repeat what has changed, how long it has lasted, and what it stops you from doing.</p></section>
        <section><strong>Ask for the plan</strong><p>Ask what the next step is, what to watch for, and when to come back.</p></section>
        <section><strong>Bring support</strong><p>If you can, ask a trusted person to join you or help you keep notes.</p></section>
        <section><strong>Try another conversation</strong><p>It is okay to ask to speak with another qualified clinician when your concern has not been addressed.</p></section>
      </div>
      <Link className="route-card route-card--compact" to="/route/summary"><ClipboardText size={22} /><span className="route-card__copy"><strong>Bring your pattern summary</strong><span>Use your saved observations to make the timeline easier to explain.</span></span><ArrowRight size={19} /></Link>
    </div>
  )
}

export function RouteCare({ urgent = false }) {
  if (!features.routeSummary) return <Navigate to="/home" replace />
  const careReady = features.routeCare
  if (!careReady) {
    return (
      <div className="screen screen--pad-bottom route-screen">
        <TopBar title={urgent ? 'Urgent care' : 'Finding care'} />
        <section className="route-review-state">
          <ShieldCheck size={30} weight="duotone" />
          <h1>Care guidance is being reviewed</h1>
          <p>Maisie will show Ontario care options here after the sources, wording, and safety guidance have completed clinical and legal review.</p>
          <Link to="/route">Back to Support</Link>
        </section>
      </div>
    )
  }
  const urgentReady = features.routeCareReviewed && ROUTE_CARE_REVIEW.clinicalReview === 'complete' && ROUTE_CARE_REVIEW.legalReview === 'complete'
  if (urgent && !urgentReady) return <Navigate to="/route/care" replace />
  if (urgent) return (
    <div className="screen screen--pad-bottom route-screen">
      <TopBar title="Urgent care" />
      <div className="route-notice route-notice--warning"><WarningCircle size={22} /><p><strong>Choose the safest next step</strong><span>Maisie cannot assess an emergency.</span></p></div>
      <div className="route-guidance-list">
        {URGENT_CARE_OPTIONS.map((item) => <section key={item.title}><strong>{item.title}</strong><p>{item.text}</p><a href={item.sourceUrl} target="_blank" rel="noreferrer">{item.sourceLabel}</a></section>)}
      </div>
    </div>
  )
  return <CareDirectory urgentReady={urgentReady} />
}
