import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react'
import { initial } from '../core/friends'
import { isAt } from '../core/geo'
import { gmapsWebUrl, openNav, wazeUrl, type LatLon } from '../core/links'
import type { Plan } from '../core/store'
import { rebase } from '../core/times'
import { hhmm, useLang } from '../i18n'
import { Icon } from '../icons'
import { colorOf, Mini } from './Result'

const COOLDOWN_MS = 60_000 // two stops in the same building must not both be skipped by one fix

const tel = (phone: string) => 'tel:' + phone.replace(/[^\d+]/g, '')

const open = (app: 'waze' | 'gmaps', s: LatLon) =>
  openNav(app === 'waze' ? wazeUrl(s) : gmapsWebUrl(null, [s]))

export function Drive({ plan, setPlan, onEnd }: { plan: Plan; setPlan: (p: Plan) => void; onEnd: () => void }) {
  const { t } = useLang()
  const last = plan.stops.length - 1
  const s = plan.stops[plan.step]
  const [arrived, setArrived] = useState('')
  const [confirming, setConfirming] = useState(false) // End trip asks first: it is one tap from the wheel
  const [asking, setAsking] = useState(false) // arrived at a stop with a phone: call or not, then move on
  const askingRef = useRef(false)
  const navOnReturn = useRef(false) // called from the prompt: open navigation once the phone app hands the screen back
  const lastAdvance = useRef(0)
  const planRef = useRef(plan)
  planRef.current = plan

  const advance = (auto: boolean, nav = auto) => {
    const p = planRef.current
    const next = { ...p, times: rebase(p.times, p.step, Date.now()), step: p.step + 1 }
    lastAdvance.current = Date.now()
    setPlan(next)
    if (auto) {
      setArrived(t('arrivedAt', { name: p.stops[p.step].name }))
      // iOS may require a tap here; the big buttons stay as the fallback.
      if (p.navApp && nav) open(p.navApp, next.stops[next.step])
    }
  }

  // Arrival detection: only works while Stopwise is on screen (iOS freezes background web apps).
  useEffect(() => {
    if (!navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const p = planRef.current
        if (askingRef.current || p.step >= p.stops.length - 1 || Date.now() - lastAdvance.current < COOLDOWN_MS) return
        if (!isAt({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }, p.stops[p.step])) return
        if (p.stops[p.step].phone) setAsking((askingRef.current = true))
        else advance(true)
      },
      () => {}, // no GPS: manual Next still works
      { enableHighAccuracy: true, maximumAge: 5000 },
    )
    return () => navigator.geolocation.clearWatch(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Keep the screen on so arrival detection keeps running (iOS 16.4+).
  useEffect(() => {
    let lock: WakeLockSentinel | undefined
    const get = () => navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {})
    get()
    const onVis = () => {
      if (document.visibilityState !== 'visible') return
      get()
      const p = planRef.current
      if (navOnReturn.current && p.navApp) open(p.navApp, p.stops[p.step])
      navOnReturn.current = false
    }
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      lock?.release()
    }
  }, [])

  const answer = (called: boolean) => {
    setAsking((askingRef.current = false))
    navOnReturn.current = called
    advance(true, !called)
  }

  const go = (app: 'waze' | 'gmaps') => {
    if (plan.navApp !== app) setPlan({ ...plan, navApp: app })
    open(app, s)
  }

  return (
    <section className="screen drive">
      {arrived && (
        <p className="toast" role="status">
          <Icon name="check" />
          {arrived}
        </p>
      )}
      {plan.step < last && (
        <button className="icon-btn endx" aria-label={t('end')} onClick={() => setConfirming(true)}>
          <Icon name="x" size={22} />
        </button>
      )}
      <div className="hero" style={{ '--c': colorOf(s) } as CSSProperties}>
        <div className="strip progress">
          {plan.stops.slice(1).map((_, k) => (
            <Fragment key={k}>
              {k > 0 && <i />}
              <Mini plan={plan} i={k + 1} className={k + 1 < plan.step ? 'done' : k + 1 === plan.step ? 'cur' : ''} />
            </Fragment>
          ))}
        </div>
        <span className={`bigface ${plan.step === last ? 'pin' : ''}`} aria-hidden="true">
          {plan.step === last ? <Icon name="pin" size={86} /> : initial(s.name)}
        </span>
        <p>{plan.step === last ? t('finalStop') : t('pickingUp')}</p>
        <h1 className="next">{s.name}</h1>
        <p className="eta when">{t('expected', { time: '' })}<b>{hhmm(plan.times[plan.step - 1])}</b></p>
        {s.phone && plan.step < last && (
          <a className="btn big wide call" href={tel(s.phone)}>
            <Icon name="phone" />
            {t('callName', { name: s.name })}
          </a>
        )}
      </div>
      <div className="row apps">
        <button className="btn big" onClick={() => go('waze')}>
          {t('waze')}
        </button>
        <button className="btn big" onClick={() => go('gmaps')}>
          {t('gmaps')}
        </button>
      </div>
      {plan.step < last ? (
        <button className="btn big wide pick" style={{ '--c': colorOf(s) } as CSSProperties} onClick={() => advance(false)}>
          <Icon name="check" />
          {t('pickedUp', { name: s.name })}
        </button>
      ) : (
        <button className="btn big wide pick" style={{ '--c': colorOf(s) } as CSSProperties} onClick={onEnd}>
          <Icon name="check" />
          {t('done')}
        </button>
      )}
      {plan.step < last && (
        <p className="then">{t('thenNext', { name: plan.stops[plan.step + 1].name, time: hhmm(plan.times[plan.step]) })}</p>
      )}
      {plan.step < last && <p className="live">{t('autoAdvance')}</p>}
      {confirming && (
        <div className="confirm" role="dialog" aria-modal="true" aria-labelledby="end-q">
          <div className="sheet">
            <h2 id="end-q">{t('endQ')}</h2>
            <button className="btn big wide keep" onClick={() => setConfirming(false)}>
              {t('keepGoing')}
            </button>
            <button className="btn ghost danger wide" onClick={onEnd}>
              {t('end')}
            </button>
          </div>
        </div>
      )}
      {asking && s.phone && (
        <div className="ask" role="dialog" aria-modal="true" aria-labelledby="ask-q" style={{ '--c': colorOf(s) } as CSSProperties}>
          <p className="toast">
            <Icon name="check" />
            {t('arrivedAt', { name: s.name })}
          </p>
          <span className="bigface" aria-hidden="true">{initial(s.name)}</span>
          <h2 id="ask-q">{t('callQ', { name: s.name })}</h2>
          <p className="num" dir="ltr">{s.phone}</p>
          <a className="btn bigcall" href={tel(s.phone)} onClick={() => answer(true)}>
            <Icon name="phone" size={32} />
            {t('callName', { name: s.name })}
          </a>
          <button className="btn big wide" onClick={() => answer(false)}>
            {t('skipCall')}
          </button>
        </div>
      )}
    </section>
  )
}
