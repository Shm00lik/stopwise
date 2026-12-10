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

const open = (app: 'waze' | 'gmaps', s: LatLon) =>
  openNav(app === 'waze' ? wazeUrl(s) : gmapsWebUrl(null, [s]))

export function Drive({ plan, setPlan, onEnd }: { plan: Plan; setPlan: (p: Plan) => void; onEnd: () => void }) {
  const { t } = useLang()
  const last = plan.stops.length - 1
  const s = plan.stops[plan.step]
  const [arrived, setArrived] = useState('')
  const lastAdvance = useRef(0)
  const planRef = useRef(plan)
  planRef.current = plan

  const advance = (auto: boolean) => {
    const p = planRef.current
    const next = { ...p, times: rebase(p.times, p.step, Date.now()), step: p.step + 1 }
    lastAdvance.current = Date.now()
    setPlan(next)
    if (auto) {
      setArrived(t('arrivedAt', { name: p.stops[p.step].name }))
      // iOS may require a tap here; the big buttons stay as the fallback.
      if (p.navApp) open(p.navApp, next.stops[next.step])
    }
  }

  // Arrival detection: only works while Stopwise is on screen (iOS freezes background web apps).
  useEffect(() => {
    if (!navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      ({ coords }) => {
        const p = planRef.current
        if (p.step >= p.stops.length - 1 || Date.now() - lastAdvance.current < COOLDOWN_MS) return
        if (isAt({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy }, p.stops[p.step])) advance(true)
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
    const onVis = () => document.visibilityState === 'visible' && get()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      lock?.release()
    }
  }, [])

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
        <button className="btn primary big wide" onClick={() => advance(false)}>
          <Icon name="check" />
          {t('pickedUp', { name: s.name })}
        </button>
      ) : (
        <button className="btn primary big wide" onClick={onEnd}>
          <Icon name="check" />
          {t('done')}
        </button>
      )}
      {plan.step < last && <p className="live">{t('autoAdvance')}</p>}
      {plan.step < last && (
        <button className="btn ghost danger" onClick={onEnd}>
          {t('end')}
        </button>
      )}
    </section>
  )
}
