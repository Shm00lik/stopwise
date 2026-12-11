import { useState, type CSSProperties } from 'react'
import { friendColor, initial } from '../core/friends'
import { NetError } from '../core/net'
import { MAX_PICKUPS } from '../core/optimize'
import { NoRouteError, planTrip } from '../core/plan'
import { loadTrip, saveTrip, type Place, type Plan, type Stop, type Trip } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { matches } from './Places'

// Hard 10 s cap: iOS standalone apps sometimes never call back, and `timeout` excludes the permission prompt.
export const here = () =>
  new Promise<GeolocationPosition>((ok, fail) => {
    setTimeout(() => fail(new Error('timeout')), 10_000)
    navigator.geolocation.getCurrentPosition(ok, fail, { enableHighAccuracy: true, timeout: 8000, maximumAge: 60_000 })
  })

export function PlanForm({ places, onPlanned }: { places: Place[]; onPlanned: (p: Plan) => void }) {
  const { t } = useLang()
  const [trip, setTrip] = useState<Trip>(() => loadTrip(places) ?? { startId: 'here', pickupIds: [], destId: '' })
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const set = (patch: Partial<Trip>) => setTrip({ ...trip, ...patch })
  const byId = (id: string) => places.find((p) => p.id === id)!
  const stop = (p: Place): Stop => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon })

  const toggle = (id: string) => {
    set({ pickupIds: trip.pickupIds.includes(id) ? trip.pickupIds.filter((x) => x !== id) : [...trip.pickupIds, id] })
    setQ('') // a pick ends the search, so everyone shows again
  }

  const go = async () => {
    setErr('')
    saveTrip(trip)
    try {
      let start: Stop
      if (trip.startId === 'here') {
        setBusy(t('locating'))
        try {
          const { coords } = await here()
          start = { name: t('hereName'), lat: coords.latitude, lon: coords.longitude }
        } catch {
          setTrip({ ...trip, startId: places.find((p) => p.id !== trip.destId && !trip.pickupIds.includes(p.id))?.id ?? 'here' })
          return setErr(t('locDenied'))
        }
      } else start = stop(byId(trip.startId))
      setBusy(t('planning'))
      onPlanned({ fromHere: trip.startId === 'here', ...(await planTrip(start, trip.pickupIds.map((id) => stop(byId(id))), stop(byId(trip.destId)), new Date())) })
    } catch (e) {
      if (e instanceof NoRouteError) setErr(t('noRoute', { from: e.from, to: e.to }))
      else if (e instanceof NetError) setErr(t(e.kind === 'offline' ? 'offline' : 'serverDown'))
      else setErr(t('error', { msg: String(e) }))
    } finally {
      setBusy('')
    }
  }

  const full = trip.pickupIds.length >= MAX_PICKUPS
  const shown = places.filter((p) => matches(p, q))
  const canPlan = !!trip.destId && !busy

  return (
    <section className="screen">
      <h1>{t('planTitle')}</h1>
      <label className="pill">
        <small>{t('start')}</small>
        <select
          value={trip.startId}
          onChange={(e) => set({ startId: e.target.value, pickupIds: trip.pickupIds.filter((id) => id !== e.target.value) })}
        >
          <option value="here">{t('here')}</option>
          {places.map((p) => (
            <option key={p.id} value={p.id} disabled={p.id === trip.destId}>
              {p.name}
            </option>
          ))}
        </select>
        <Icon name="down" size={22} />
      </label>

      <div className="field" role="group" aria-label={t('pickups')}>
        {places.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} />}
        <div className="faces">
          {shown.map((p) => {
            const on = trip.pickupIds.includes(p.id)
            const off = p.id === trip.startId || p.id === trip.destId || (full && !on)
            return (
              <button key={p.id} className="f" style={{ '--c': friendColor(p.id) } as CSSProperties} aria-pressed={on} disabled={off} onClick={() => toggle(p.id)}>
                {on && (
                  <span className="ok">
                    <Icon name="check" size={17} />
                  </span>
                )}
                <span className="face" aria-hidden="true">
                  {initial(p.name)}
                </span>
                {p.name}
              </button>
            )
          })}
        </div>
        {full && <p className="hint">{t('maxPickups', { n: MAX_PICKUPS })}</p>}
      </div>

      <label className="pill">
        <small>{t('destination')}</small>
        <select
          value={trip.destId}
          onChange={(e) =>
            set({
              destId: e.target.value,
              pickupIds: trip.pickupIds.filter((id) => id !== e.target.value),
              startId: trip.startId === e.target.value ? 'here' : trip.startId,
            })
          }
        >
          <option value="" disabled>
            {t('choose')}
          </option>
          {places.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <Icon name="down" size={22} />
      </label>

      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="cta">
        <button className="btn primary big wide" disabled={!canPlan} onClick={go}>
          {!busy && <Icon name="route" />}
          {busy || (err ? t('retry') : t('planBtn'))}
        </button>
      </div>
    </section>
  )
}
