import { useEffect, useState, type CSSProperties } from 'react'
import { friendColor, initial } from '../core/friends'
import { gmapsWebUrl, openNav } from '../core/links'
import { leaveAt } from '../core/times'
import type { Plan, Stop } from '../core/store'
import { hhmm, useLang } from '../i18n'
import { Icon } from '../icons'
import { MapView } from '../MapView'

export const colorOf = (s: Stop) => friendColor(s.id ?? s.name) // plans saved before ids existed fall back to the name

/** Round avatar for a stop: you, a friend's coloured initial, or the destination pin. */
export function Mini({ plan, i, className = '' }: { plan: Plan; i: number; className?: string }) {
  const s = plan.stops[i]
  const end = i === plan.stops.length - 1
  return i === 0 || end ? (
    <span className={`mini me ${className}`}>
      <Icon name={i === 0 ? 'me' : 'pin'} size={i === 0 ? 22 : 20} />
    </span>
  ) : (
    <span className={`mini ${className}`} style={{ '--c': colorOf(s) } as CSSProperties} aria-hidden="true">
      {initial(s.name)}
    </span>
  )
}

/** The saved "here" name is in the language of when it was planned, so name it in today's. */
const stopName = (plan: Plan, i: number, t: (k: 'hereName') => string) => (i === 0 && plan.fromHere ? t('hereName') : plan.stops[i].name)

export function StopList({ plan }: { plan: Plan }) {
  const { t } = useLang()
  const last = plan.stops.length - 1
  return (
    <ol className="stops">
      {plan.stops.map((_, i) => (
        <li key={i} className={i === last ? 'end' : ''}>
          <Mini plan={plan} i={i} />
          <span className="sname">{stopName(plan, i, t)}</span>
          {i > 0 && <small className="gap" dir="ltr">+{Math.round(plan.legsS[i - 1] / 60)}</small>}
          {i === 0 ? <time>{t('now')}</time> : <time>{hhmm(plan.times[i - 1])}</time>}
        </li>
      ))}
    </ol>
  )
}

/** The clock, re-read every 10 s, so the times on screen follow it. */
function useNow() {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export function Result({ plan: planned, onDrive, onEdit }: { plan: Plan; onDrive: () => void; onEdit: () => void }) {
  const { t } = useLang()
  const plan = leaveAt(planned, useNow()) // "leaving now" stays true while you look at the trip
  const totalS = plan.legsS.reduce((a, b) => a + b, 0)
  const [from, ...rest] = plan.stops
  const last = plan.stops.length - 1
  return (
    <section className="screen">
      <div className="head">
        <p>{t('arriveAt', { name: plan.stops[last].name })}</p>
        <b className="clock">{hhmm(plan.times[plan.times.length - 1])}</b>
        <div className="stats">
          <span>{t('minutes', { min: Math.round(totalS / 60) })}</span>
          <span>{t('km', { km: (plan.distM / 1000).toFixed(1) })}</span>
          <span>{t('leavingNow')}</span>
        </div>
      </div>
      <MapView
        className="map rounded"
        points={plan.stops.map((s, i) => ({ ...s, name: stopName(plan, i, t), label: i === 0 ? 'start' : i === last ? 'dest' : String(i), color: i > 0 && i < last ? colorOf(s) : undefined, initial: initial(s.name) }))}
        line={plan.geometry}
      />
      <StopList plan={plan} />
      <div className="cta">
        <button className="btn primary big wide" data-tour="drive" onClick={onDrive}>
          <Icon name="route" />
          {t('startDriving')}
        </button>
      </div>
      <div className="stack">
        <button className="btn wide" onClick={() => openNav(gmapsWebUrl(plan.fromHere ? null : from, rest))}>
          {t('wholeRoute')}
        </button>
        <button className="btn ghost wide" onClick={onEdit}>
          {t('editTrip')}
        </button>
      </div>
    </section>
  )
}
