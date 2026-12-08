import { gmapsWebUrl, openNav } from '../core/links'
import type { Plan } from '../core/store'
import { hhmm, useLang } from '../i18n'
import { Icon } from '../icons'
import { MapView } from '../MapView'

export function StopList({ plan, current }: { plan: Plan; current?: number }) {
  const last = plan.stops.length - 1
  return (
    <ol className="rail stops">
      {plan.stops.map((s, i) => (
        <li key={i} className={i === current ? 'current' : i < (current ?? 0) ? 'past' : ''}>
          <span className={`node ${i === 0 ? 'start' : i === last ? 'dest' : 'stop'}`}>
            {i === last ? <Icon name="flag" size={16} /> : i > 0 && i}
          </span>
          <div className="stop-line">
            <span className="sname">{s.name}</span>
            <time>{hhmm(i === 0 ? plan.leave : plan.times[i - 1])}</time>
          </div>
        </li>
      ))}
    </ol>
  )
}

export function Result({ plan, onDrive, onEdit }: { plan: Plan; onDrive: () => void; onEdit: () => void }) {
  const { t } = useLang()
  const totalS = plan.legsS.reduce((a, b) => a + b, 0)
  const [from, ...rest] = plan.stops
  const last = plan.stops.length - 1
  return (
    <section className="screen">
      <div className="full-bleed" style={{ marginBlockStart: -12 }}>
        <MapView
          points={plan.stops.map((s, i) => ({ ...s, label: i === 0 ? 'start' : i === last ? 'dest' : String(i) }))}
          line={plan.geometry}
        />
      </div>
      <div className="summary">
        <div className="arrive">
          <span className="hint">{t('arrival')}</span>
          <span className="clock">{hhmm(plan.times[plan.times.length - 1])}</span>
        </div>
        <div className="facts">
          <b>{t('minutes', { min: Math.round(totalS / 60) })}</b>
          <br />
          {t('km', { km: (plan.distM / 1000).toFixed(1) })} · {t('leavingNow')}
        </div>
      </div>
      <StopList plan={plan} />
      <div className="cta">
        <button className="btn primary big wide" onClick={onDrive}>
          <Icon name="nav" />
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
