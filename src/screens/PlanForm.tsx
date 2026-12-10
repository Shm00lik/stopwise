import { useState } from 'react'
import { NetError } from '../core/net'
import { MAX_PICKUPS, obeys, type Rule } from '../core/optimize'
import { NoRouteError, planTrip, RulesError } from '../core/plan'
import { keepRules, loadTrip, saveTrip, type Place, type Plan, type Stop, type Trip } from '../core/store'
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
  const [draft, setDraft] = useState({ a: '', kind: 'first', b: '' })
  const set = (patch: Partial<Trip>) => {
    const next = { ...trip, ...patch }
    setTrip({ ...next, rules: keepRules(next.rules, next.pickupIds) })
  }
  const pair = draft.kind === 'before' || draft.kind === 'after'
  const addRule = () => {
    const r: Rule =
      draft.kind === 'after' ? { kind: 'before', a: draft.b, b: draft.a }
      : pair ? { kind: 'before', a: draft.a, b: draft.b }
      : { kind: draft.kind as Rule['kind'], a: draft.a }
    set({ rules: [...(trip.rules ?? []), r] })
    setDraft({ ...draft, a: '', b: '' })
  }
  const ruleText = (r: Rule) => [byId(r.a).name, t(r.kind), r.b ? byId(r.b).name : ''].join(' ').trim()
  const byId = (id: string) => places.find((p) => p.id === id)!
  const stop = (p: Place): Stop => ({ name: p.name, lat: p.lat, lon: p.lon })

  const toggle = (id: string) =>
    set({ pickupIds: trip.pickupIds.includes(id) ? trip.pickupIds.filter((x) => x !== id) : [...trip.pickupIds, id] })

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
      onPlanned({ fromHere: trip.startId === 'here', ...(await planTrip(start, trip.pickupIds.map((id) => stop(byId(id))), stop(byId(trip.destId)), new Date(), obeys(trip.rules ?? [], trip.pickupIds))) })
    } catch (e) {
      if (e instanceof RulesError) setErr(t('rulesConflict'))
      else if (e instanceof NoRouteError) setErr(t('noRoute', { from: e.from, to: e.to }))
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
      <div className="top">
        <h1>{t('plan')}</h1>
      </div>
      {/* The form is drawn as the route itself: start → pickups → destination. */}
      <ol className="rail">
        <li>
          <span className="node start" />
          <label className="field">
            <span>{t('start')}</span>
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
          </label>
        </li>

        <li>
          <span className="node stop">{trip.pickupIds.length || ''}</span>
          <div className="field" role="group" aria-label={t('pickups')}>
            <span>
              {t('pickups')} {trip.pickupIds.length > 0 && <span className="count">· {trip.pickupIds.length}</span>}
            </span>
            {places.length > 6 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} />}
            <div className="chips">
              {shown.map((p) => {
                const on = trip.pickupIds.includes(p.id)
                const off = p.id === trip.startId || p.id === trip.destId || (full && !on)
                return (
                  <button key={p.id} className="chip" aria-pressed={on} disabled={off} onClick={() => toggle(p.id)}>
                    {on && <Icon name="check" size={18} />}
                    {p.name}
                  </button>
                )
              })}
            </div>
            {full && <p className="hint">{t('maxPickups', { n: MAX_PICKUPS })}</p>}
          </div>
          {trip.pickupIds.length >= 2 && (
            <div className="field rules" role="group" aria-label={t('rules')}>
              <span>{t('rules')}</span>
              {trip.rules?.map((r, i) => (
                <div key={i} className="rule">
                  <span>{ruleText(r)}</span>
                  <button
                    className="btn ghost"
                    aria-label={t('removeRule', { rule: ruleText(r) })}
                    onClick={() => set({ rules: trip.rules!.filter((_, j) => j !== i) })}
                  >
                    <Icon name="x" size={18} />
                  </button>
                </div>
              ))}
              <div className="rule-add">
                <select aria-label={t('ruleWho')} value={draft.a} onChange={(e) => setDraft({ ...draft, a: e.target.value })}>
                  <option value="" disabled>
                    {t('ruleWho')}
                  </option>
                  {trip.pickupIds.map((id) => (
                    <option key={id} value={id}>
                      {byId(id).name}
                    </option>
                  ))}
                </select>
                <select aria-label={t('ruleKind')} value={draft.kind} onChange={(e) => setDraft({ ...draft, kind: e.target.value })}>
                  {(['first', 'notFirst', 'last', 'notLast', 'before', 'after'] as const).map((k) => (
                    <option key={k} value={k}>
                      {t(k)}
                    </option>
                  ))}
                </select>
                {pair && (
                  <select aria-label={t('ruleOther')} value={draft.b} onChange={(e) => setDraft({ ...draft, b: e.target.value })}>
                    <option value="" disabled>
                      {t('ruleOther')}
                    </option>
                    {trip.pickupIds
                      .filter((id) => id !== draft.a)
                      .map((id) => (
                        <option key={id} value={id}>
                          {byId(id).name}
                        </option>
                      ))}
                  </select>
                )}
                <button
                  className="btn ghost"
                  disabled={!trip.pickupIds.includes(draft.a) || (pair && (!trip.pickupIds.includes(draft.b) || draft.b === draft.a))}
                  onClick={addRule}
                >
                  {t('addRule')}
                </button>
              </div>
            </div>
          )}
        </li>

        <li>
          <span className="node dest">
            <Icon name="flag" size={16} />
          </span>
          <label className="field">
            <span>{t('destination')}</span>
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
          </label>
        </li>
      </ol>

      {err && (
        <p className="error" role="alert">
          {err}
        </p>
      )}
      <div className="cta">
        <button className="btn primary big wide" disabled={!canPlan} onClick={go}>
          {busy || (err ? t('retry') : t('planBtn'))}
        </button>
      </div>
    </section>
  )
}
