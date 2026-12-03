import { useEffect, useRef, useState } from 'react'
import { X } from '@phosphor-icons/react'
import { useLocation } from 'react-router-dom'
import { features } from '../config/features.js'
import { useStore } from '../state/store.jsx'
import {
  flushPendingPilotMetrics,
  PILOT_SETTINGS_EVENT,
  readPilotConsent,
  readPilotUsagePreference,
  savePilotUsagePreference,
  savePilotConsent,
  syncPilotConsent,
} from '../lib/pilotMetrics.js'
import { PRIVACY_POLICY_URL } from '../config/legal.js'

export default function PilotConsent() {
  const { state } = useStore()
  const { pathname } = useLocation()
  const [consent, setConsent] = useState(readPilotConsent)
  const [usagePreference, setUsagePreference] = useState(readPilotUsagePreference)
  const [open, setOpen] = useState(false)
  const [settingsRequested, setSettingsRequested] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const dialogRef = useRef(null)
  const hasAccount = Boolean(state.accountId)
  const eligibleForFirstPrompt = Boolean(state.onboarded && pathname === '/home')

  useEffect(() => {
    const refresh = () => {
      setConsent(readPilotConsent(state.accountId))
      setUsagePreference(readPilotUsagePreference())
    }
    const openSettings = () => {
      setConsent(readPilotConsent(state.accountId))
      setUsagePreference(readPilotUsagePreference())
      setSettingsRequested(true)
      setOpen(true)
    }
    window.addEventListener('maisie:pilot-consent-changed', refresh)
    window.addEventListener('maisie:pilot-usage-changed', refresh)
    window.addEventListener(PILOT_SETTINGS_EVENT, openSettings)
    return () => {
      window.removeEventListener('maisie:pilot-consent-changed', refresh)
      window.removeEventListener('maisie:pilot-usage-changed', refresh)
      window.removeEventListener(PILOT_SETTINGS_EVENT, openSettings)
    }
  }, [state.accountId])

  useEffect(() => {
    if (!features.pilotMode || !eligibleForFirstPrompt) return
    const usage = readPilotUsagePreference()
    const saved = readPilotConsent(state.accountId)
    const needsAccountChoices = hasAccount && !saved.decided
    if (!usage.acknowledged || needsAccountChoices) {
      setUsagePreference(usage)
      setConsent(needsAccountChoices ? { ...saved, usage: true, feedback: true, contact: true } : saved)
      setSettingsRequested(false)
      setOpen(true)
      return
    }
    setUsagePreference(usage)
    setConsent(saved)
  }, [eligibleForFirstPrompt, hasAccount, state.accountId])

  useEffect(() => {
    if (open) dialogRef.current?.focus()
  }, [open])

  if (!features.pilotMode || !open) return null

  async function persist(nextConsent, nextUsageEnabled) {
    setSaving(true)
    setSaveError('')

    let savedConsent = nextConsent
    if (hasAccount) {
      savedConsent = { decided: true, usage: nextConsent.usage === true, feedback: nextConsent.feedback === true, contact: nextConsent.contact === true }
      const synced = await syncPilotConsent(savedConsent)
      if (!synced) {
        setSaving(false)
        setSaveError('Your pilot choices could not be saved. Check your connection and try again.')
        return
      }
      setConsent(savePilotConsent(savedConsent, state.accountId))
    }

    const savedUsage = savePilotUsagePreference(nextUsageEnabled)
    setUsagePreference(savedUsage)
    void flushPendingPilotMetrics()
    setSaving(false)
    setOpen(false)
    setSettingsRequested(false)
  }

  const save = () => persist(consent, usagePreference.enabled)
  const decline = () => persist({ usage: false, feedback: false, contact: false }, false)

  return (
    <div className="pilot-consent-backdrop" role="presentation">
      <section ref={dialogRef} className="pilot-consent" role="dialog" aria-modal="true" aria-labelledby="pilot-consent-title" tabIndex={-1}>
        {settingsRequested && <button className="pilot-consent__close" type="button" aria-label="Close" onClick={() => { setOpen(false); setSettingsRequested(false) }}><X size={20} /></button>}
        <p className="pilot-consent__eyebrow">Pilot app usage</p>
        <h2 id="pilot-consent-title">Help improve Maisie?</h2>
        <p className="pilot-consent__intro">Choose what you would like to share during the pilot. You can change this anytime in Me.</p>
        <PilotChoices
          consent={consent}
          setConsent={setConsent}
          usagePreference={usagePreference}
          setUsagePreference={setUsagePreference}
          hasAccount={hasAccount}
          disabled={saving}
        />
        <PilotConsentNote hasAccount={hasAccount} />
        {saveError && <p className="pilot-consent__error" role="alert">{saveError}</p>}
        <div className="pilot-consent__actions">
          <button type="button" className="btn btn--primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save choices'}</button>
          <button type="button" className="btn btn--ghost" onClick={decline} disabled={saving}>{settingsRequested ? 'Turn all off' : 'Continue without sharing'}</button>
        </div>
      </section>
    </div>
  )
}

function PilotChoices({ consent, setConsent, usagePreference, setUsagePreference, hasAccount, disabled }) {
  return <>
    <label className="pilot-consent__choice">
      <input type="checkbox" checked={usagePreference.enabled} disabled={disabled} onChange={(event) => setUsagePreference((value) => ({ ...value, enabled: event.target.checked }))} />
      <span><strong>Share app usage</strong><small>Share combined counts for onboarding, check-ins, tools, and whether features worked.</small></span>
    </label>
    {hasAccount && <>
      <label className="pilot-consent__choice">
        <input type="checkbox" checked={consent.usage} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, usage: event.target.checked }))} />
        <span><strong>Link pilot activity to my account</strong><small>Help us understand your pilot experience across check-ins and tools.</small></span>
      </label>
      <label className="pilot-consent__choice">
        <input type="checkbox" checked={consent.feedback} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, feedback: event.target.checked }))} />
        <span><strong>Share quick feedback</strong><small>Share the feedback option you choose after using a tool.</small></span>
      </label>
      <label className="pilot-consent__choice">
        <input type="checkbox" checked={consent.contact} disabled={disabled} onChange={(event) => setConsent((value) => ({ ...value, contact: event.target.checked }))} />
        <span><strong>Contact me about the pilot</strong><small>Allow Maisie to email me about my pilot experience.</small></span>
      </label>
    </>}
  </>
}

function PilotConsentNote({ hasAccount }) {
  return <p className="pilot-consent__note">Basic app usage does not include your name, email, period dates, symptoms, or health answers.{hasAccount ? ' If you choose account-linked sharing, it helps us understand your experience over time.' : ''} <a className="privacy-link" href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">Privacy Policy</a></p>
}
