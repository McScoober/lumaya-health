import { useEffect, useRef, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { features } from '../config/features.js'
import { useStore } from '../state/store.jsx'
import {
  PILOT_SETTINGS_EVENT,
  readPilotConsent,
  recordPilotMetric,
  savePilotConsent,
  syncPilotConsent,
} from '../lib/pilotMetrics.js'
import { PRIVACY_POLICY_URL } from '../config/legal.js'

export default function PilotConsent() {
  const { state } = useStore()
  const [consent, setConsent] = useState(readPilotConsent)
  const [open, setOpen] = useState(false)
  const [settingsRequested, setSettingsRequested] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const dialogRef = useRef(null)
  const eligible = Boolean(state.onboarded && state.accountId)

  useEffect(() => {
    const refresh = () => setConsent(readPilotConsent(state.accountId))
    const openSettings = () => {
      setConsent(readPilotConsent(state.accountId))
      setSettingsRequested(true)
      setOpen(true)
    }
    window.addEventListener('maisie:pilot-consent-changed', refresh)
    window.addEventListener(PILOT_SETTINGS_EVENT, openSettings)
    return () => {
      window.removeEventListener('maisie:pilot-consent-changed', refresh)
      window.removeEventListener(PILOT_SETTINGS_EVENT, openSettings)
    }
  }, [state.accountId])

  useEffect(() => {
    if (!features.pilotMode || !eligible) return
    const saved = readPilotConsent(state.accountId)
    if (!saved.decided) {
      setConsent({ ...saved, usage: true, feedback: true, contact: true })
      setSettingsRequested(false)
      setOpen(true)
      return
    }
    setConsent(saved)
  }, [eligible, state.accountId])

  useEffect(() => {
    if (open) dialogRef.current?.focus()
  }, [open])

  if (!features.pilotMode || !open) return null

  async function persist(nextConsent) {
    const saved = { decided: true, usage: nextConsent.usage === true, feedback: nextConsent.feedback === true, contact: nextConsent.contact === true }
    setSaving(true)
    setSaveError('')
    const synced = await syncPilotConsent(saved)
    setSaving(false)
    if (!synced) {
      setSaveError('Your pilot choices could not be saved. Check your connection and try again.')
      return
    }
    setConsent(savePilotConsent(saved, state.accountId))
    if (saved.usage) void recordPilotMetric('daily_active')
    setOpen(false)
    setSettingsRequested(false)
  }

  const save = () => persist(consent)
  const decline = () => persist({ usage: false, feedback: false, contact: false })

  return (
    <div className="pilot-consent-backdrop" role="presentation">
      <section ref={dialogRef} className="pilot-consent" role="dialog" aria-modal="true" aria-labelledby="pilot-consent-title" tabIndex={-1}>
        {settingsRequested && <button className="pilot-consent__close" type="button" aria-label="Close" onClick={() => { setOpen(false); setSettingsRequested(false) }}><X size={20} /></button>}
        <p className="pilot-consent__eyebrow">Optional pilot sharing</p>
        <h2 id="pilot-consent-title">Help improve Maisie?</h2>
        <p className="pilot-consent__intro">Your choice won't affect how you use the app or what supporters can see.</p>
        <PilotChoices consent={consent} setConsent={setConsent} disabled={saving} />
        <PilotConsentNote />
        {saveError && <p className="pilot-consent__error" role="alert">{saveError}</p>}
        <div className="pilot-consent__actions">
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save choices'}</button>
          <button type="button" className="btn btn--ghost" onClick={decline} disabled={saving}>{settingsRequested ? 'Turn all off' : 'Continue without sharing'}</button>
        </div>
      </section>
    </div>
  )
}

function PilotChoices({ consent, setConsent, disabled }) {
  return <>
    <label className="pilot-consent__choice">
      <input type="checkbox" checked={consent.usage} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, usage: event.target.checked }))} />
      <span><strong>Share how I use Maisie</strong><small>Help us improve by sharing basic app activity, such as check-ins and tools used.</small></span>
    </label>
    <label className="pilot-consent__choice">
      <input type="checkbox" checked={consent.feedback} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, feedback: event.target.checked }))} />
      <span><strong>Share quick feedback</strong><small>Share the feedback option you choose after using a tool.</small></span>
    </label>
    <label className="pilot-consent__choice">
      <input type="checkbox" checked={consent.contact} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, contact: event.target.checked }))} />
      <span><strong>Contact me about the pilot</strong><small>Allow Maisie to email me about my pilot experience.</small></span>
    </label>
  </>
}

function PilotConsentNote() {
  return <p className="pilot-consent__note">If you choose to share, we use a participant code to understand how often Maisie features are used. Your health and tracker answers aren't included. You can change your choices anytime in Me. <a className="privacy-link" href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">Privacy Policy</a></p>
}
