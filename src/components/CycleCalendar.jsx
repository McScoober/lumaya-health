import { useEffect, useRef, useState } from 'react'
import { ArrowUUpLeft, CaretDown, CaretLeft, CaretRight, Drop, PencilSimple, Smiley } from '@phosphor-icons/react'
import { useStore } from '../state/store.jsx'
import { saveLabel } from '../lib/saveStatus.js'
import { dateKeyLocal } from '../engine/cyclePredictor.js'
import { periodDate } from '../engine/cycleHistory.js'
import { calendarCell, calendarDate, calendarMonthBounds, monthSelection, monthStart, swipeDirection } from '../lib/calendar.js'
import { initialHistoryStart, monthCacheKey } from '../lib/historyWindow.js'
import { ENERGY_OPTIONS, moodFromLog } from '../lib/dailyMood.js'
import { FLOW_OPTIONS } from '../lib/trackingPreferences.js'
import { MOOD_ITEM_DEFINITIONS } from '../engine/moodPms.js'
import { groupLoggedSymptoms } from '../content/symptomClusters.js'
import PeriodDaySheet from './PeriodDaySheet.jsx'
import PeriodEstimate from './PeriodEstimate.jsx'
import { CycleHistorySheet } from './CycleHistory.jsx'
import { Card } from './ui.jsx'

const displayMonth = date => date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })
const fullDate = date => date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })

function estimateStyle(number, total) {
  if (!number || total < 2) return undefined
  const fade = 100 - Math.round(48 * (number - 1) / (total - 1))
  return { '--estimate-ink': `color-mix(in srgb, #8d3865 ${fade}%, white)` }
}

function MonthPicker({ month, earliest, latest, onChange }) {
  const [year, setYear] = useState(null)
  const button = useRef(null)
  const root = useRef(null)
  const open = year !== null
  function close() {
    setYear(null)
    button.current?.focus({ preventScroll: true })
  }
  useEffect(() => {
    if (!open) return
    function outside(event) {
      if (!root.current?.contains(event.target)) setYear(null)
    }
    function escape(event) {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open])
  return (
    <div className="cal-picker" ref={root} onBlur={event => {
      if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setYear(null)
    }}>
      <button type="button" className="cal-picker__toggle" ref={button} aria-expanded={open}
        onClick={() => open ? close() : setYear(month.getFullYear())}>
        {displayMonth(month)} <CaretDown size={14} weight="bold" aria-hidden="true" />
      </button>
      {open && <div className="cal-picker__panel" role="group" aria-label="Choose month and year">
        <div className="cal-picker__year">
          <button type="button" aria-label="Previous year" onClick={() => setYear(year - 1)} disabled={year <= earliest.getFullYear()}><CaretLeft /></button>
          <strong aria-live="polite">{year}</strong>
          <button type="button" aria-label="Next year" onClick={() => setYear(year + 1)} disabled={year >= latest.getFullYear()}><CaretRight /></button>
        </div>
        <div className="cal-picker__months">
          {Array.from({ length: 12 }, (_, i) => {
            const date = new Date(year, i, 1)
            return <button key={i} type="button" aria-pressed={month.getTime() === date.getTime()}
              aria-label={displayMonth(date)} disabled={date > latest}
              onClick={() => { onChange(date); close() }}>
              {date.toLocaleDateString('en-US', { month: 'short' })}
            </button>
          })}
        </div>
      </div>}
    </div>
  )
}

function DaySummary({ cell, position, onCheckin, onPeriod, disabled, rough }) {
  const { log = {}, date, recorded, flow, logged, possible, predicted, future, isToday } = cell
  const startLabel = rough ? 'Possible start' : 'Estimated start'
  const mood = moodFromLog(log)?.label || log.mood
  const flowLabel = FLOW_OPTIONS.find(item => item.value === flow)?.label || flow
  const energy = ENERGY_OPTIONS.find(item => item.value === log.energy)?.label
  const symptoms = groupLoggedSymptoms([log]).flatMap(cluster => cluster.symptoms.map(item => item.name))
  const impacts = (log.impact || []).filter(item => item !== 'fine')
  const brief = [
    recorded && (flowLabel ? flowLabel + ' flow' : 'Period recorded'),
    mood && (mood === 'Mixed / not sure' ? mood : mood + ' mood'),
    energy && energy + ' energy',
    ...symptoms,
    typeof log.pain === 'number' && 'Pain ' + log.pain + '/10',
    log.sleepHours && 'Sleep ' + log.sleepHours + (/\d/.test(log.sleepHours) ? ' h' : ''),
    log.rested, log.movement,
  ].filter(Boolean)
  const more = [
    ...brief.slice(3),
    ...MOOD_ITEM_DEFINITIONS.filter(item => log.moodItems?.[item.id]).map(item => item.label + ' ' + log.moodItems[item.id] + '/4'),
    log.functionalImpact && log.functionalImpact !== 'none' && ('Daily impact · ' + (log.functionalImpact === 'a_lot' ? 'A lot' : 'A little')),
    impacts.length && 'Affected ' + impacts.join(', '),
  ].filter(Boolean)
  return (
    <section className="calendar-inspector" aria-label="Selected day">
      <div aria-live="polite" aria-atomic="true">
        <div className="cal-day-heading">
          <strong>{isToday ? 'Today' : date.toLocaleDateString('en-US', { weekday: 'short' })}, {date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</strong>
          {position.day ? <span>{future ? 'Est. cycle day ' : 'Cycle day '}{position.day}</span>
            : future && <span>{predicted ? startLabel : 'Upcoming'}</span>}
        </div>
        {brief.length > 0 ? <p>{brief.slice(0, 3).join(' · ')}</p> : logged && <p>Check-in</p>}
        {possible && <p>{cell.estimatedFrom
          ? `This may be part of the period you logged on ${periodDate(cell.estimatedFrom)}.`
          : 'Possible period day. You haven’t confirmed it yet.'}</p>}
        {isToday && predicted && <p>{startLabel}</p>}
      </div>
      {more.length > 0 && <details><summary>More details</summary><p>{more.join(' · ')}</p></details>}
      {!future && <div className="cal-quick-actions">
        <button type="button" className="cal-quick-period" disabled={disabled} onClick={onPeriod}>
          <Drop weight="duotone" aria-hidden="true" />
          {recorded ? 'Edit period' : possible ? 'Review period' : 'Log period'}
        </button>
        <button type="button" className="cal-quick-checkin" disabled={disabled} onClick={onCheckin}>
          <Smiley weight="duotone" aria-hidden="true" />
          {logged ? 'Edit check-in' : 'Check in'}
        </button>
      </div>}
    </section>
  )
}

export default function CycleCalendar({ today, selected, position, onSelect, onCheckin, startEditing }) {
  const { state, dispatch, syncStatus, periodForecast: forecast, cycleHistory, loadHistoryMonth } = useStore()
  const [draft, setDraft] = useState(startEditing ? {} : null)
  const [editMonth, setEditMonth] = useState(null)
  const [showHistory, setShowHistory] = useState(false)
  const [showPeriod, setShowPeriod] = useState(false)
  const [saved, setSaved] = useState(null)
  const [loaded, setLoaded] = useState(null)
  const [retry, setRetry] = useState(0)
  const drag = useRef(null)
  const suppressClick = useRef(false)
  const month = editMonth || monthStart(selected.date)
  const monthKey = dateKeyLocal(month)
  const current = monthStart(calendarDate(today))
  const { earliest, latest } = calendarMonthBounds(current, Boolean(draft))
  const needsHistory = state.accountId && monthKey < initialHistoryStart()
  const request = needsHistory ? monthCacheKey(state.accountId, month) : null
  const busy = request && request !== loaded?.key
  const failed = request && !busy && !loaded.ok
  const blocked = Boolean(busy || failed)
  useEffect(() => {
    if (!request) return
    let active = true
    loadHistoryMonth(calendarDate(monthKey)).then(ok => {
      if (active) setLoaded({ key: request, ok })
    })
    return () => { active = false }
  }, [request, monthKey, loadHistoryMonth, retry])
  const changeMonth = target => {
    if (target < earliest || target > latest) return
    if (draft) setEditMonth(target)
    else onSelect(monthSelection(selected.key, target, today, forecast, state))
  }
  const step = delta => changeMonth(monthStart(month, delta))
  const cells = Array.from({ length: new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate() }, (_, i) =>
    calendarCell(dateKeyLocal(new Date(month.getFullYear(), month.getMonth(), i + 1)), today, state, forecast))
  const count = Object.keys(draft || {}).length
  const rough = ['initial', 'variable'].includes(forecast.planningMode)
  const estimateLabel = rough ? 'Possible start' : 'Estimated start'
  const total = forecast.calendarWindows.length
  const monthWindows = forecast.calendarWindows.filter(window =>
    monthStart(window.earliestStart) <= month && monthStart(window.latestStart) >= month)
  const visibleEstimate = monthWindows.find(window => window.number === selected.estimateNumber) || monthWindows[0]
  const undo = saved && state.periodUndo?.id === saved.id
  function openDate(key, edit = false) {
    setShowHistory(false)
    setSaved(null)
    onSelect(key)
    if (edit) setDraft({})
  }
  function toggle(cell) {
    if (!draft) return onSelect(cell.key)
    if (blocked || cell.future) return
    setDraft(prev => {
      const changes = { ...prev }
      if (cell.key in changes) delete changes[cell.key]
      else changes[cell.key] = !cell.recorded
      return changes
    })
  }
  function finish(save) {
    if (save && count && !blocked) {
      const id = Date.now()
      dispatch({ type: 'SAVE_PERIOD_DATES', changes: draft, id, editedAt: new Date(id).toISOString() })
      setSaved({ id, count })
      onSelect(Object.keys(draft).at(-1))
    }
    setDraft(null)
    setEditMonth(null)
  }
  return (
    <>
      <Card className="calendar-card">
        <div className="calendar-month">
          <button className="cal-arrow" type="button" aria-label="Previous month" disabled={month <= earliest} onClick={() => step(-1)}><CaretLeft weight="bold" /></button>
          <MonthPicker month={month} earliest={earliest} latest={latest} onChange={changeMonth} />
          <button className="cal-arrow" type="button" aria-label="Next month" disabled={month >= latest} onClick={() => step(1)}><CaretRight weight="bold" /></button>
        </div>
        <div className="cal-toolbar">
          {draft ? <strong>Tap dates to add or remove</strong> : month <= current &&
            <button type="button" className="cal-edit" title="Edit period dates" aria-label="Edit period dates"
              disabled={blocked} onClick={() => {
                setSaved(null)
                setDraft({})
              }}>
              <span><PencilSimple size={14} aria-hidden="true" /> Edit dates</span>
            </button>}
          {(draft ? monthKey !== dateKeyLocal(current) : !selected.isToday) &&
            <button type="button" className="cal-today" onClick={() => draft ? setEditMonth(current) : onSelect(today)}>
              <span><ArrowUUpLeft size={15} weight="bold" aria-hidden="true" /> Today</span>
            </button>}
        </div>
        {busy && <p role="status">Loading saved days…</p>}
        {failed && <div role="alert">Couldn’t load this month. <button type="button" onClick={() => {
          setLoaded(null)
          setRetry(value => value + 1)
        }}>Retry</button></div>}
        <div className="cal" role="group" aria-label={displayMonth(month)}
          onPointerDown={e => {
            suppressClick.current = false
            drag.current = e.isPrimary && e.button === 0 ? { x: e.clientX, y: e.clientY } : null
          }}
          onPointerCancel={() => { drag.current = null }}
          onPointerUp={e => {
            if (!drag.current) return
            const delta = swipeDirection(e.clientX - drag.current.x, e.clientY - drag.current.y)
            drag.current = null
            if (delta) { suppressClick.current = true; step(delta) }
          }}
          onClickCapture={e => { if (suppressClick.current && e.detail) { e.stopPropagation(); suppressClick.current = false } }}>
          {['S','M','T','W','T','F','S'].map((label, i) => <span className="cal__dow" key={i}>{label}</span>)}
          {Array.from({ length: month.getDay() }, (_, i) => <span aria-hidden="true" key={'blank' + i} />)}
          {cells.map(cell => {
            const period = draft?.[cell.key] ?? cell.recorded
            const possible = cell.possible && !period
            const dotted = possible || (!draft && cell.predicted)
            return <button type="button" key={cell.key}
              data-estimate={draft ? undefined : cell.estimateNumber}
              style={draft ? undefined : estimateStyle(cell.estimateNumber, total)}
              className={['cal__date', period && 'is-period', dotted && 'is-estimate', possible && 'is-possible', cell.logged && 'has-entry',
                draft && cell.key in draft && 'is-changed'].filter(Boolean).join(' ')}
              aria-label={[fullDate(cell.date), period && (draft ? 'Period day' : 'Period recorded'),
                dotted && (cell.possible ? 'Possible period day' : cell.estimateNumber > 1 ? `${estimateLabel} ${cell.estimateNumber} of ${total}, less certain` : estimateLabel), cell.logged && 'Check-in'].filter(Boolean).join(', ')}
              aria-pressed={draft ? period : cell.key === selected.key}
              aria-current={cell.isToday ? 'date' : undefined}
              disabled={Boolean(draft && (cell.future || blocked))}
              onClick={() => toggle(cell)}>
              <span>{cell.date.getDate()}</span>
            </button>
          })}
        </div>
        {!draft && <div className="calendar-key">
          <span><i className="key-period" />Period</span>
          {cells.some(c => c.possible) && <span><i className="key-estimate key-possible" />Possible day</span>}
          {cells.some(c => c.predicted) && <span><i className="key-estimate" style={estimateStyle(visibleEstimate?.number, total)} />{estimateLabel}</span>}
          <span><i className="key-entry" />Check-in</span>
        </div>}
        {draft ? <section className="calendar-inspector cal-draft">
          <strong role="status">{count ? count + (count === 1 ? ' date changed' : ' dates changed') : 'Edit period dates'}</strong>
          <div className="cal-actions">
            <button type="button" disabled={!count || blocked} onClick={() => finish(true)}>Save dates</button>
            <button type="button" onClick={() => finish(false)}>Cancel</button>
          </div>
        </section> : <div className="calendar-inspector-wrap">
          {undo && <div className="cal-undo" role="status">
            {saveLabel(syncStatus, saved.count === 1 ? 'Period date updated' : saved.count + ' period dates updated')}
            <button type="button" onClick={() => { dispatch({ type: 'UNDO_PERIOD_DATES', id: saved.id }); setSaved(null) }}>Undo</button>
          </div>}
          <DaySummary key={selected.key} cell={selected} position={position} onCheckin={onCheckin}
            onPeriod={() => setShowPeriod(true)} disabled={blocked} rough={rough} />
        </div>}
      </Card>
      {!draft && <PeriodEstimate forecast={forecast} visibleEstimate={visibleEstimate} futureMonth={month > current ? month : null}
        onSelectDate={onSelect} today={today}
        onReview={() => cycleHistory.current ? setShowHistory(true) : openDate(today, true)} />}
      {showHistory && <CycleHistorySheet history={cycleHistory} reviewing
        onClose={() => setShowHistory(false)} onOpenCalendar={openDate} />}
      {showPeriod && !selected.future && <PeriodDaySheet dateKey={selected.key} onClose={() => setShowPeriod(false)} onSave={() => setShowPeriod(false)} />}
    </>
  )
}
