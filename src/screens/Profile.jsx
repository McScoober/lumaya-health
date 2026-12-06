import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'
import {
  Bell, Cake, CaretRight, ChartBar, CheckCircle, CloudArrowUp, Database, IdentificationCard, Info,
  DeviceMobile, DownloadSimple, Lightbulb, PencilSimple, ShieldCheck, SlidersHorizontal, Trash, UsersThree, Wrench, X,
} from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { Button, Chip, ChipGroup } from '../components/ui.jsx'
import InlineDropdown from '../components/InlineDropdown.jsx'
import FoodSupportCard from '../components/FoodSupportCard.jsx'
import SupportAccess from '../components/SupportAccess.jsx'
import BirthMonthYearFields from '../components/BirthMonthYearFields.jsx'
import { supabase } from '../lib/supabase.js'
import { clearLegacyHealthStorage } from '../lib/trackerRecords.js'
import { clearSignupDraft } from '../lib/signupDraft.js'
import { clearGuestTracker } from '../lib/guestTracker.js'
import { clearMaisieDeviceStorage } from '../lib/deviceStorage.js'
import { deleteCurrentAccount } from '../lib/sync.js'
import { ageBandFromBirthDate } from '../lib/age.js'
import {
  profilePayloadForTrackingModules,
  DIET_PREFERENCES,
  foodSensitiveModeIsActive,
  PERIOD_PRODUCTS,
  trackingModulesFromProfile,
  visibleTrackingModules,
} from '../lib/trackingPreferences.js'
import { healthBackgroundProgress, healthBackgroundValues } from '../lib/healthBackground.js'
import { features } from '../config/features.js'
import {
  PILOT_SETTINGS_EVENT,
  readPilotUsagePreference,
  savePilotUsagePreference,
} from '../lib/pilotMetrics.js'
import { PRIVACY_POLICY_URL } from '../config/legal.js'
import { FOUNDER_TEST_PROFILES, buildFounderTestProfile, founderTestProfileDefinition } from '../engine/fixtures/founderTestProfiles.js'
import { accountCanUseFounderProfiles } from '../lib/founderTestAccess.js'

const SA_OPTIONS = ['Student', 'Athlete', 'Both', 'Neither']
const SLEEP_OPTIONS = ['Early to bed, early to rise', 'Night owl', 'All over the place']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
]

function shouldOfferIosHomeScreenInstall() {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false
  if (document.documentElement.classList.contains('native-app')) return false

  const isIos = /iPad|iPhone|iPod/i.test(navigator.userAgent)
    || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const isStandalone = navigator.standalone === true
    || window.matchMedia?.('(display-mode: standalone)').matches

  return isIos && !isStandalone
}

export default function Profile() {
  const navigate = useNavigate()
  const { state, dispatch } = useStore()
  const { profile, identity, notifyPrefs } = state
  const hasSavedAccount = Boolean(state.accountId)
  const [activeSheet, setActiveSheet] = useState(null)
  const [sheetClosing, setSheetClosing] = useState(false)
  const [toast, setToast] = useState('')
  const [pilotUsageEnabled, setPilotUsageEnabled] = useState(() => readPilotUsagePreference().enabled)
  const [founderProfilesEnabled, setFounderProfilesEnabled] = useState(false)
  const [offerHomeScreenInstall] = useState(shouldOfferIosHomeScreenInstall)
  const [birthMonth, setBirthMonth] = useState(identity.birthMonth)
  const [birthDay, setBirthDay] = useState(identity.birthDay)
  const [birthYear, setBirthYear] = useState(identity.birthYear)
  const triggerRef = useRef(null)
  const closeTimerRef = useRef(null)

  const trackingModules = useMemo(() => trackingModulesFromProfile(profile), [profile])
  const trackingCount = Object.entries(trackingModules).filter(([id, enabled]) => id !== 'core' && enabled).length
  const backgroundProgress = useMemo(
    () => healthBackgroundProgress(healthBackgroundValues(state.answers, state.history)),
    [state.answers, state.history],
  )
  const ageDisplay = identity.ageBand === '18+' ? '18+ years old' : identity.ageBand ? `${identity.ageBand} years old` : 'Teen account'
  const birthLabel = birthMonth && birthYear
    ? `${MONTHS[birthMonth - 1].slice(0, 3)}${birthDay ? ` ${birthDay},` : ''} ${birthYear}`
    : 'Add'
  const birthError = birthMonth && birthDay && birthYear && !ageBandFromBirthDate(birthMonth, birthDay, birthYear)
    ? 'Maisie is for people age 13 and up.'
    : ''

  function flash(message) {
    setToast(message)
    window.setTimeout(() => setToast(''), 1800)
  }

  function openSheet(name, event) {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    triggerRef.current = event?.currentTarget || null
    setSheetClosing(false)
    setActiveSheet(name)
  }

  const closeSheet = useCallback(() => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
    setSheetClosing(true)
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    closeTimerRef.current = window.setTimeout(() => {
      setActiveSheet(null)
      setSheetClosing(false)
      triggerRef.current?.focus()
    }, reduceMotion ? 0 : 190)
  }, [])

  useEffect(() => () => {
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current)
  }, [])

  useEffect(() => {
    let active = true
    const accessOptions = {
      allowedEmails: import.meta.env.VITE_FOUNDER_TEST_EMAILS,
      dev: import.meta.env.DEV,
      search: window.location.search,
    }

    if (!hasSavedAccount) {
      setFounderProfilesEnabled(false)
      return () => { active = false }
    }

    if (accountCanUseFounderProfiles({ email: identity.email }, accessOptions)) {
      setFounderProfilesEnabled(true)
    }

    if (supabase) {
      supabase.auth.getUser().then(({ data }) => {
        if (active) setFounderProfilesEnabled(accountCanUseFounderProfiles(data?.user, accessOptions))
      }).catch(() => {
        if (active) setFounderProfilesEnabled(false)
      })
    }

    return () => { active = false }
  }, [hasSavedAccount, identity.email])

  function updateProfile(payload, message = 'Preferences saved') {
    dispatch({ type: 'SET_PROFILE', payload })
    flash(message)
  }

  function updateBirthDate(month, day, year) {
    setBirthMonth(month)
    setBirthDay(day)
    setBirthYear(year)
    if (!ageBandFromBirthDate(month, day, year)) return
    dispatch({ type: 'SET_BIRTH_MONTH_YEAR', birthMonth: month, birthDay: day, birthYear: year })
    flash('Birthday saved')
  }

  async function clearDeviceData() {
    if (supabase && hasSavedAccount) {
      const { error } = await supabase.auth.signOut({ scope: 'local' })
      if (error) {
        flash('Could not sign out. Please try again.')
        return
      }
    }
    clearLegacyHealthStorage(localStorage)
    clearSignupDraft(localStorage)
    clearGuestTracker(localStorage)
    clearMaisieDeviceStorage(localStorage)
    dispatch({ type: 'RESET' })
    navigate('/', { replace: true })
  }

  async function deleteSavedAccount() {
    if (!supabase || !hasSavedAccount) throw new Error('Account deletion is not available right now.')
    await deleteCurrentAccount()
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    clearLegacyHealthStorage(localStorage)
    clearSignupDraft(localStorage)
    clearGuestTracker(localStorage)
    dispatch({ type: 'RESET' })
    navigate('/', { replace: true })
  }

  function downloadData() {
    const exportData = {
      version: 1,
      exportedAt: new Date().toISOString(),
      profile: {
        name: identity.name,
        email: identity.email,
        ageBand: identity.ageBand,
        birthMonth: identity.birthMonth,
        birthYear: identity.birthYear,
        preferences: profile,
      },
      answers: state.answers,
      dailyLogs: state.dailyLogs,
      periodLogs: state.periodLogs,
      reminderPreferences: state.notifyPrefs,
    }
    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `maisie-data-${new Date().toISOString().slice(0, 10)}.json`
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 0)
    flash('Your data download is ready')
  }

  function loadFounderTestProfile(profileId) {
    const testProfile = buildFounderTestProfile(profileId)
    const definition = founderTestProfileDefinition(profileId)
    const userId = state.accountId
    const currentIdentity = state.identity

    dispatch({
      type: 'HYDRATE',
      payload: {
        ...testProfile,
        userId,
        identity: {
          ...testProfile.identity,
          email: currentIdentity.email,
          consentedAt: currentIdentity.consentedAt,
          privacyAckAt: currentIdentity.privacyAckAt || testProfile.identity.privacyAckAt,
        },
      },
    })
    closeSheet()
    flash(`${definition?.label.split(' · ')[0] || 'Test profile'} loaded`)
    navigate('/patterns?tab=signals')
  }

  return (
    <div className="screen screen--pad-bottom profile-screen">
      {toast && <div className="toast" role="status">{toast}</div>}

      <h1 className="profile-screen__title">Me</h1>

      <section className="profile-identity" aria-label="Your profile">
        <div className="profile-avatar" aria-hidden="true">
          {(identity.name || 'M').trim().charAt(0).toUpperCase()}
        </div>
        <div className="profile-identity__copy">
          <h2>{identity.name || 'Maisie user'}</h2>
          <p>{ageDisplay}</p>
        </div>
        <button className="profile-icon-button" type="button" aria-label="Edit profile" onClick={(event) => openSheet('profile', event)}>
          <PencilSimple size={20} weight="regular" aria-hidden="true" />
        </button>
      </section>

      <ProfileGroup label="My Maisie">
        <ProfileRow
          Icon={CloudArrowUp}
          tone="sage"
          title={hasSavedAccount ? 'Account saved' : 'Tracker on this device'}
          subtitle={hasSavedAccount ? 'Available across your devices.' : 'Add an email to use another device.'}
          value={hasSavedAccount ? 'Saved' : 'Device'}
          valueTone={hasSavedAccount ? 'success' : undefined}
          onClick={(event) => openSheet('account', event)}
        />
        <ProfileRow Icon={SlidersHorizontal} tone="sage" title="What I track" subtitle="Choose your check-in areas." value={`${trackingCount} on`} onClick={(event) => openSheet('tracking', event)} />
        <ProfileRow Icon={IdentificationCard} title="My health background" subtitle="Review what personalizes Maisie." value={backgroundProgress.complete ? 'Review' : `${Math.round(backgroundProgress.ratio * 100)}%`} onClick={() => navigate('/me/health-background', { state: { from: 'me' } })} />
        <ProfileRow Icon={Lightbulb} title="Tips and preferences" subtitle="Personalize the guidance you see." onClick={(event) => openSheet('tips', event)} />
        <ProfileRow Icon={Bell} title="Check-in reminders" subtitle="Set your reminder preference." value={notifyPrefs.periodCheckin ? 'On' : 'Off'} onClick={(event) => openSheet('reminders', event)} />
        <ProfileRow Icon={Cake} tone="sage" title="Birthday" subtitle="Keep age guidance current." value={birthLabel} onClick={(event) => openSheet('birthday', event)} />
        {offerHomeScreenInstall && <ProfileRow Icon={DeviceMobile} tone="sage" title="Add Maisie to Home Screen" subtitle="Open Maisie like an app from your iPhone." onClick={(event) => openSheet('install', event)} />}
      </ProfileGroup>

      <ProfileGroup label="Support and privacy">
        <ProfileRow Icon={UsersThree} tone="sage" title="People I trust" subtitle="Manage who can see support updates." value="Manage" onClick={(event) => openSheet('support', event)} />
        <ProfileRow Icon={Database} title="My information" subtitle="Review storage and device controls." onClick={(event) => openSheet('data', event)} />
        {features.pilotMode && <ProfileRow Icon={ChartBar} title="Pilot app usage" subtitle="Share combined feature and reliability counts." value={pilotUsageEnabled ? 'On' : 'Off'} valueTone={pilotUsageEnabled ? 'success' : undefined} onClick={(event) => openSheet('usage', event)} />}
        {features.pilotMode && hasSavedAccount && <ProfileRow Icon={ChartBar} title="Pilot choices" subtitle="Change optional activity, feedback, and contact choices." onClick={() => window.dispatchEvent(new Event(PILOT_SETTINGS_EVENT))} />}
        <ProfileRow Icon={Info} title="About Maisie" subtitle="Privacy, sources, terms, and support." onClick={(event) => openSheet('about', event)} />
      </ProfileGroup>

      {founderProfilesEnabled && (
        <ProfileGroup label="Founder testing">
          <ProfileRow Icon={Wrench} tone="sage" title="Test profiles" subtitle="Load a fictional scenario in this account." value="12" onClick={(event) => openSheet('test-profiles', event)} />
        </ProfileGroup>
      )}

      <aside className="profile-privacy-note">
        <span aria-hidden="true"><ShieldCheck size={19} weight="duotone" /></span>
        <p><strong>Invited supporters do not see daily answers or pain ratings.</strong> You choose whether to share a summary and can change access later.</p>
      </aside>

      {activeSheet && createPortal(
        <ProfileSheet title={sheetTitle(activeSheet)} onClose={closeSheet} closing={sheetClosing} wide={activeSheet === 'support'}>
          {activeSheet === 'profile' && (
            <EditProfilePanel name={identity.name} onSave={(name) => {
              dispatch({ type: 'SET_IDENTITY', payload: { name } })
              flash('Profile saved')
              closeSheet()
            }} />
          )}
          {activeSheet === 'account' && (
            <AccountPanel
              email={identity.email}
              hasSavedAccount={hasSavedAccount}
              onAddEmail={() => navigate('/auth?next=/me&source=post-onboarding')}
              onOpenData={() => setActiveSheet('data')}
            />
          )}
          {activeSheet === 'tracking' && (
            <TrackingPanel profile={profile} dailyLogs={state.dailyLogs} modules={trackingModules} hideFoodContent={profile.hideFoodContent === true} onSave={(modules, hideFoodContent, context, restoreFoodContent) => {
              updateProfile({ ...profilePayloadForTrackingModules(modules, { hideFoodContent, restoreFoodContent }), ...context }, 'Tracking preferences saved')
              closeSheet()
            }} />
          )}
          {activeSheet === 'tips' && <TipsPanel profile={profile} notifyPrefs={notifyPrefs} updateProfile={updateProfile} dispatch={dispatch} />}
          {activeSheet === 'reminders' && (
            <RemindersPanel enabled={notifyPrefs.periodCheckin} reminderTime={notifyPrefs.reminderTime || '20:30'} onChange={(payload) => {
              dispatch({ type: 'SET_NOTIFY', payload })
              flash('Reminder preference saved')
            }} />
          )}
          {activeSheet === 'birthday' && <BirthdayPanel birthMonth={birthMonth} birthDay={birthDay} birthYear={birthYear} birthError={birthError} onChange={updateBirthDate} />}
          {activeSheet === 'install' && <InstallPanel onDone={closeSheet} />}
          {activeSheet === 'support' && <SupportAccess compact />}
          {activeSheet === 'data' && <DataPanel hasSavedAccount={hasSavedAccount} onDownload={downloadData} onClear={clearDeviceData} onDelete={deleteSavedAccount} />}
          {activeSheet === 'usage' && <PilotUsagePanel enabled={pilotUsageEnabled} onChange={(enabled) => {
            savePilotUsagePreference(enabled)
            setPilotUsageEnabled(enabled)
            flash(enabled ? 'Pilot app usage is on' : 'Pilot app usage is off')
          }} />}
          {activeSheet === 'test-profiles' && <FounderTestProfilesPanel onLoad={loadFounderTestProfile} />}
          {activeSheet === 'about' && <AboutPanel />}
        </ProfileSheet>,
        document.body,
      )}
    </div>
  )
}

function sheetTitle(sheet) {
  return {
    profile: 'Edit profile', account: 'Account', tracking: 'What I track',
    tips: 'Tips and preferences', reminders: 'Check-in reminders', birthday: 'Birthday',
    install: 'Add Maisie to Home Screen',
    support: 'People I trust', data: 'My information', usage: 'Pilot app usage', 'test-profiles': 'Test profiles', about: 'About Maisie',
  }[sheet]
}

function ProfileGroup({ label, children }) {
  return <section className="profile-group"><p className="profile-group__label">{label}</p><div className="profile-list">{children}</div></section>
}

function ProfileRow({ Icon, tone, title, subtitle, value, valueTone, onClick }) {
  return (
    <button className="profile-row" type="button" onClick={onClick}>
      <span className={`profile-row__icon ${tone === 'sage' ? 'profile-row__icon--sage' : ''}`} aria-hidden="true"><Icon size={21} weight="regular" /></span>
      <span className="profile-row__copy"><strong>{title}</strong><span>{subtitle}</span></span>
      {value && <span className={`profile-row__value ${valueTone === 'success' ? 'profile-row__value--success' : ''}`}>{value}</span>}
      <CaretRight className="profile-row__caret" size={17} weight="bold" aria-hidden="true" />
    </button>
  )
}

function ProfileSheet({ title, onClose, children, wide = false, closing = false }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    function onKeyDown(event) { if (event.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div className={`profile-sheet-backdrop ${closing ? 'profile-sheet-backdrop--closing' : ''}`} role="presentation" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className={`profile-sheet ${wide ? 'profile-sheet--wide' : ''} ${closing ? 'profile-sheet--closing' : ''}`} role="dialog" aria-modal="true" aria-labelledby="profile-sheet-title">
        <div className="profile-sheet__grabber" aria-hidden="true" />
        <header className="profile-sheet__header">
          <h2 id="profile-sheet-title">{title}</h2>
          <button ref={closeRef} className="profile-sheet__close" type="button" aria-label="Close" onClick={onClose}><X size={20} weight="bold" aria-hidden="true" /></button>
        </header>
        <div className="profile-sheet__body">{children}</div>
      </section>
    </div>
  )
}

function EditProfilePanel({ name, onSave }) {
  const [draft, setDraft] = useState(name || '')
  return (
    <form className="profile-panel" onSubmit={(event) => { event.preventDefault(); onSave(draft.trim()) }}>
      <p className="profile-panel__intro">Choose the name you want Maisie to use.</p>
      <label className="profile-field" htmlFor="profile-name"><span>Name</span><input id="profile-name" className="input" value={draft} maxLength={60} autoComplete="name" onChange={(event) => setDraft(event.target.value)} /></label>
      <Button block disabled={!draft.trim()}>Save changes</Button>
    </form>
  )
}

function AccountPanel({ email, hasSavedAccount, onAddEmail, onOpenData }) {
  return (
    <div className="profile-panel">
      <div className={`profile-account-summary ${hasSavedAccount ? 'profile-account-summary--saved' : ''}`}>
        {hasSavedAccount ? <CheckCircle size={24} weight="fill" aria-hidden="true" /> : <CloudArrowUp size={24} weight="duotone" aria-hidden="true" />}
        <div><strong>{hasSavedAccount ? 'Saved to your account' : 'Saved on this device'}</strong><span>{hasSavedAccount ? email || 'Signed in' : 'Add an email to use Maisie on another device.'}</span></div>
      </div>
      {!hasSavedAccount && <Button block onClick={onAddEmail}>Add email</Button>}
      <Button variant="ghost" block onClick={onOpenData}>My information and device controls</Button>
    </div>
  )
}

function TrackingPanel({ profile, dailyLogs, modules, hideFoodContent, onSave }) {
  const [draft, setDraft] = useState(modules)
  const [hideFood, setHideFood] = useState(hideFoodContent)
  const [restoreFoodContent, setRestoreFoodContent] = useState(false)
  const [dietPreferences, setDietPreferences] = useState(profile.dietPreferences || [])
  const [periodProducts, setPeriodProducts] = useState(profile.periodProducts || [])
  const availableModules = visibleTrackingModules()
  const foodSensitive = foodSensitiveModeIsActive(profile, dailyLogs)
  function toggleContext(value, current, setCurrent) {
    const exclusive = new Set(['No preference', 'Prefer not to say'])
    if (current.includes(value)) return setCurrent(current.filter((item) => item !== value))
    if (exclusive.has(value)) return setCurrent([value])
    setCurrent([...current.filter((item) => !exclusive.has(item)), value])
  }
  function toggleModule(moduleId, on) {
    setDraft((current) => ({ ...current, [moduleId]: on }))
    if (moduleId !== 'food') return
    if (on) {
      setHideFood(false)
      setRestoreFoodContent(true)
    } else {
      setRestoreFoodContent(false)
    }
  }
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Choose what appears in check-ins and personalized learning. Existing entries are not removed.</p>
      <div className="profile-toggle-list">
        {availableModules.map((module) => module.locked
          ? <Toggle key={module.id} label={module.label} desc={module.description} on disabled />
          : <Toggle key={module.id} label={module.label} desc={module.description} on={draft[module.id]} onChange={(on) => toggleModule(module.id, on)} />)}
      </div>
      {draft.food && !hideFood && !foodSensitive && (
        <div className="profile-panel__section">
          <h3>Diet preferences</h3>
          {DIET_PREFERENCES.length > 4
            ? <InlineDropdown multiple exclusiveValues={['No preference', 'Prefer not to say']} value={dietPreferences} options={DIET_PREFERENCES.map((option) => ({ value: option, label: option }))} placeholder="Choose any that apply" onChange={setDietPreferences} />
            : <div className="chips">{DIET_PREFERENCES.map((option) => <Chip key={option} selected={dietPreferences.includes(option)} onClick={() => toggleContext(option, dietPreferences, setDietPreferences)}>{option}</Chip>)}</div>}
        </div>
      )}
      {draft.bleedingDetail && (
        <div className="profile-panel__section">
          <h3>Period products</h3>
          {PERIOD_PRODUCTS.length > 4
            ? <InlineDropdown multiple exclusiveValues={['No preference', 'Prefer not to say']} value={periodProducts} options={PERIOD_PRODUCTS.map((option) => ({ value: option, label: option }))} placeholder="Choose any that apply" onChange={setPeriodProducts} />
            : <div className="chips">{PERIOD_PRODUCTS.map((option) => <Chip key={option} selected={periodProducts.includes(option)} onClick={() => toggleContext(option, periodProducts, setPeriodProducts)}>{option}</Chip>)}</div>}
        </div>
      )}
      {foodSensitive && <FoodSupportCard compact />}
      <Button block onClick={() => onSave(draft, hideFood, { dietPreferences, periodProducts }, restoreFoodContent)}>Save changes</Button>
    </div>
  )
}

function TipsPanel({ profile, notifyPrefs, updateProfile, dispatch }) {
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">These choices help Maisie keep guidance relevant without making assumptions.</p>
      <div className="profile-panel__section"><h3>School and activity</h3><ChipGroup options={SA_OPTIONS} value={profile.studentAthlete} onChange={(studentAthlete) => updateProfile({ studentAthlete })} columns={2} /></div>
      <div className="profile-panel__section"><h3>Sleep habits</h3><ChipGroup options={SLEEP_OPTIONS} value={profile.sleep} onChange={(sleep) => updateProfile({ sleep })} stack /></div>
      <div className="profile-toggle-list">
        <Toggle label="Phase-based tips" desc="Use your cycle timing when choosing tips." on={notifyPrefs.phaseTips} onChange={(phaseTips) => dispatch({ type: 'SET_NOTIFY', payload: { phaseTips } })} />
      </div>
    </div>
  )
}

function RemindersPanel({ enabled, reminderTime, onChange }) {
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Choose whether Maisie should use your learned period window for reminder preferences.</p>
      <div className="profile-toggle-list"><Toggle label="Period check-ins" desc="Keep this preference ready for private device reminders." on={enabled} onChange={(periodCheckin) => onChange({ periodCheckin })} /></div>
      {enabled && <label className="profile-field" htmlFor="reminder-time"><span>Reminder time</span><input id="reminder-time" className="input" type="time" value={reminderTime} onChange={(event) => onChange({ reminderTime: event.target.value })} /></label>}
      <p className="profile-panel__note">Native iPhone notifications are not enabled yet. Maisie will ask permission before sending any.</p>
    </div>
  )
}

function BirthdayPanel({ birthMonth, birthDay, birthYear, birthError, onChange }) {
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Maisie uses your birthday to keep age guidance current.</p>
      <BirthMonthYearFields idPrefix="profile-birth" birthMonth={birthMonth} birthDay={birthDay} birthYear={birthYear} onChange={onChange} />
      {birthError && <p className="profile-panel__error" role="alert">{birthError}</p>}
    </div>
  )
}

function InstallPanel({ onDone }) {
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Add Maisie to your iPhone so you can open it from your Home Screen.</p>
      <ol className="profile-install-steps">
        <li><span>1</span><p><strong>Open Maisie in Safari</strong>If you are using another browser, open <span className="profile-install-url">app.maisiehealth.com</span> in Safari first.</p></li>
        <li><span>2</span><p><strong>Tap the Share button</strong>It is the square with an arrow pointing up.</p></li>
        <li><span>3</span><p><strong>Choose Add to Home Screen</strong>Scroll through the Safari actions if you do not see it right away.</p></li>
        <li><span>4</span><p><strong>Tap Add</strong>Keep “Open as Web App” turned on if Safari shows that choice.</p></li>
      </ol>
      <p className="profile-panel__note">Maisie will appear on your Home Screen and open in its own app window.</p>
      <Button block onClick={onDone}>Done</Button>
    </div>
  )
}

function DataPanel({ hasSavedAccount, onDownload, onClear, onDelete }) {
  const [confirmingClear, setConfirmingClear] = useState(false)
  const [clearing, setClearing] = useState(false)
  const [clearError, setClearError] = useState('')
  const [confirmingDelete, setConfirmingDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  async function deleteAccount() {
    if (deleting) return
    setDeleting(true)
    setDeleteError('')
    try {
      await onDelete()
    } catch (error) {
      if (import.meta.env.DEV) console.error('Account deletion failed', error)
      setDeleteError('Your account could not be deleted. Please try again.')
      setDeleting(false)
    }
  }

  async function clearDevice() {
    if (clearing) return
    setClearing(true)
    setClearError('')
    try {
      await onClear()
    } catch (error) {
      if (import.meta.env.DEV) console.error('Clearing device failed', error)
      setClearError('This device could not be cleared. Please try again.')
      setClearing(false)
    }
  }

  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">{hasSavedAccount ? 'Your account information stays available after you clear this device.' : 'Your tracker is stored only on this device. Clearing it cannot be undone.'}</p>
      <div className="profile-data-note"><ShieldCheck size={22} weight="duotone" aria-hidden="true" /><p>Daily answers and pain ratings are not included in supporter access.</p></div>
      <a className="privacy-link profile-policy-link" href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">Read our Privacy Policy</a>
      <Button variant="secondary" block onClick={onDownload}><DownloadSimple size={19} weight="bold" aria-hidden="true" /> Download my data</Button>
      {!confirmingClear && <Button variant="ghost" block className="profile-destructive-action" onClick={() => setConfirmingClear(true)}>{hasSavedAccount ? 'Sign out and clear this device' : 'Clear this device'}</Button>}
      {hasSavedAccount && <p className="profile-panel__note">This signs you out and clears this device. It does not delete your account.</p>}
      {confirmingClear && (
        <section className="profile-delete-confirm" aria-labelledby="clear-device-title">
          <div>
            <h3 id="clear-device-title">Clear this device?</h3>
            <p>{hasSavedAccount
              ? 'This signs you out and removes Maisie information stored on this device. Your account information will still be available when you sign in again.'
              : 'This removes your tracker and Maisie preferences from this device. It cannot be undone.'}</p>
          </div>
          {clearError && <p className="profile-panel__error" role="alert">{clearError}</p>}
          <div className="profile-delete-confirm__actions">
            <Button variant="ghost" disabled={clearing} onClick={() => { setConfirmingClear(false); setClearError('') }}>Cancel</Button>
            <Button className="profile-delete-confirm__button" disabled={clearing} onClick={clearDevice}>
              {clearing ? 'Clearing...' : 'Clear device'}
            </Button>
          </div>
        </section>
      )}
      {hasSavedAccount && !confirmingDelete && (
        <Button variant="ghost" block className="profile-destructive-action" onClick={() => setConfirmingDelete(true)}>
          <Trash size={19} weight="bold" aria-hidden="true" /> Delete my account
        </Button>
      )}
      {hasSavedAccount && confirmingDelete && (
        <section className="profile-delete-confirm" aria-labelledby="delete-account-title">
          <div>
            <h3 id="delete-account-title">Delete account permanently?</h3>
            <p>This removes your account and saved Maisie information. It cannot be undone.</p>
          </div>
          {deleteError && <p className="profile-panel__error" role="alert">{deleteError}</p>}
          <div className="profile-delete-confirm__actions">
            <Button variant="ghost" disabled={deleting} onClick={() => { setConfirmingDelete(false); setDeleteError('') }}>Cancel</Button>
            <Button className="profile-delete-confirm__button" disabled={deleting} onClick={deleteAccount}>
              {deleting ? 'Deleting...' : 'Delete permanently'}
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}

function PilotUsagePanel({ enabled, onChange }) {
  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Combined pilot counts help us understand which parts of Maisie are used and whether they work properly.</p>
      <Toggle
        label="Share app usage"
        desc="Includes completed onboarding and check-ins, tools used, and save or sync results. It does not include your health answers."
        on={enabled}
        onChange={onChange}
      />
      <p className="profile-panel__note">These combined counts are not connected to your name, email, tracker entries, or device.</p>
      <a className="privacy-link profile-policy-link" href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">Read our Privacy Policy</a>
    </div>
  )
}

function FounderTestProfilesPanel({ onLoad }) {
  const [selected, setSelected] = useState('')
  const [confirming, setConfirming] = useState(false)
  const selectedProfile = founderTestProfileDefinition(selected)
  const groups = [...new Set(FOUNDER_TEST_PROFILES.map((profile) => profile.group))]

  if (confirming && selectedProfile) {
    return (
      <div className="profile-panel">
        <section className="founder-test-confirm" aria-labelledby="founder-test-confirm-title">
          <div className="founder-test-confirm__icon" aria-hidden="true"><Wrench size={24} weight="duotone" /></div>
          <div>
            <h3 id="founder-test-confirm-title">Load {selectedProfile.label.split(' · ')[0]}?</h3>
            <p>This replaces the tracker answers, period dates, and check-ins saved in this account with fictional test data. It does not affect the other founder accounts.</p>
          </div>
        </section>
        <p className="profile-panel__note founder-test-confirm__note">Download this account’s current data first if you may need it again.</p>
        <div className="founder-test-actions">
          <Button variant="ghost" onClick={() => setConfirming(false)}>Back</Button>
          <Button onClick={() => onLoad(selected)}>Replace and load</Button>
        </div>
      </div>
    )
  }

  return (
    <div className="profile-panel">
      <p className="profile-panel__intro">Choose a fictional profile to review Maisie’s existing descriptive signals and no-flag controls.</p>
      <div className="founder-test-groups">
        {groups.map((group) => (
          <section className="founder-test-group" key={group} aria-labelledby={`founder-test-${group.replace(/\W+/g, '-').toLowerCase()}`}>
            <h3 id={`founder-test-${group.replace(/\W+/g, '-').toLowerCase()}`}>{group}</h3>
            <div className="founder-test-list">
              {FOUNDER_TEST_PROFILES.filter((profile) => profile.group === group).map((profile) => (
                <button
                  className={`founder-test-option ${selected === profile.id ? 'founder-test-option--selected' : ''}`}
                  type="button"
                  key={profile.id}
                  aria-pressed={selected === profile.id}
                  onClick={() => setSelected(profile.id)}
                >
                  <span className="founder-test-option__radio" aria-hidden="true"><span /></span>
                  <span><strong>{profile.label}</strong><small>{profile.expected}</small></span>
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <Button block disabled={!selected} onClick={() => setConfirming(true)}>Review and load</Button>
    </div>
  )
}

function AboutPanel() {
  return (
    <div className="profile-panel">
      <div className="profile-about-mark" aria-hidden="true">M</div>
      <h3 className="profile-about-title">Maisie Health</h3>
      <p className="profile-panel__intro">Maisie helps teens understand what they are experiencing, prepare for care, and navigate what comes next.</p>
      <div className="profile-about-list">
        <div><strong>Not a diagnosis</strong><span>Maisie uses only what you log and does not diagnose medical conditions.</span></div>
        <div><strong>Sources</strong><span>Educational articles include their sources where available.</span></div>
        <div><strong>Privacy</strong><span><a className="privacy-link" href={PRIVACY_POLICY_URL} target="_blank" rel="noreferrer">Read our Privacy Policy</a></span></div>
        <div><strong>Version</strong><span>1.0.0</span></div>
      </div>
    </div>
  )
}

function Toggle({ label, desc, on, onChange, disabled = false }) {
  return (
    <div className="profile-toggle-row">
      <div><strong>{label}</strong>{desc && <span>{desc}</span>}</div>
      <button className="profile-switch" type="button" role="switch" aria-checked={Boolean(on)} aria-label={label} disabled={disabled} onClick={() => onChange?.(!on)}><span /></button>
    </div>
  )
}
