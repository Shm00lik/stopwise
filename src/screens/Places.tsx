import { useState, type CSSProperties } from 'react'
import { friendColor, initial } from '../core/friends'
import { readShare } from '../core/share'
import type { Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { PlaceEditor } from './PlaceEditor'
import { ShareHome } from './ShareHome'

export const matches = (p: Place, q: string) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase())

export function Places({
  places,
  setPlaces,
  home,
  setHome,
  onShared,
  onBack,
  saved,
  startAdding,
  onTour,
}: {
  places: Place[]
  setPlaces: (p: Place[]) => void
  home: Place | null
  setHome: (p: Place | null) => void
  onShared: (p: Place) => void // a share link pasted into search
  onBack: () => void // to Plan
  saved?: string // name of a place just added from a link
  startAdding?: boolean // the tour's last button opens the add-place form
  onTour: () => void // replay the first-run tour
}) {
  const { t, lang, setLang } = useLang()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Place | 'new' | 'home' | null>(startAdding ? 'new' : null)
  const [sharing, setSharing] = useState(false)

  if (editing === 'home') {
    return (
      <PlaceEditor
        place={home}
        near={places[0]}
        title={t('myHome')}
        namePh={t('homeNamePh')}
        isHome
        onCancel={() => setEditing(null)}
        onSave={(p) => (setHome(p), setEditing(null))}
        onDelete={home ? () => (setHome(null), setEditing(null)) : undefined}
      />
    )
  }
  if (editing) {
    const cur = editing === 'new' ? null : editing
    return (
      <PlaceEditor
        place={cur}
        near={places[0]}
        onCancel={() => setEditing(null)}
        onSave={(p) => {
          setPlaces(cur ? places.map((x) => (x.id === p.id ? p : x)) : [...places, p])
          setEditing(null)
        }}
        onDelete={cur ? () => (setPlaces(places.filter((x) => x.id !== cur.id)), setEditing(null)) : undefined}
      />
    )
  }

  const move = (i: number, d: -1 | 1) => {
    const next = [...places]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setPlaces(next)
  }
  const shown = places.map((p, i) => ({ p, i })).filter(({ p }) => matches(p, q))

  return (
    <section className="screen">
      <div className="top">
        <button className="icon-btn back" aria-label={t('plan')} onClick={onBack}>
          <Icon name="back" size={26} />
        </button>
        <h1>{t('places')}</h1>
        <span className="top-actions">
          <button className="btn lang" onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>
            <Icon name="globe" size={22} />
            <span className="sr">{t('language')}</span>
          </button>
          <button className="icon-btn flat" aria-label={t('tourHelp')} onClick={onTour}>
            <Icon name="help" />
          </button>
          <button className="icon-btn accent" aria-label={t('addPlace')} data-tour={places.length ? 'add' : undefined} onClick={() => setEditing('new')}>
            <Icon name="plus" />
          </button>
        </span>
      </div>
      {saved && (
        <div className="toast" role="status">
          <Icon name="check" />
          {t('savedPlace', { name: saved })}
        </div>
      )}
      {home ? (
        <div className="home">
          <button className="cell" aria-label={`${t('myHome')}: ${home.name}`} onClick={() => setEditing('home')}>
            <span className="badge"><Icon name="home" size={26} /></span>
            <span className="grow">
              <small>{t('myHome')}</small>
              <b>{home.name}</b>
              <span className="addr">{home.address}</span>
            </span>
          </button>
          <button className="btn share" onClick={() => setSharing(true)}>
            <Icon name="qr" size={18} />
            {t('share')}
          </button>
        </div>
      ) : (
        <button className="home-empty" onClick={() => setEditing('home')}>
          <span className="badge"><Icon name="home" size={26} /></span>
          <span>
            <b>{t('addHome')}</b>
            <small>{t('addHomeHint')}</small>
          </span>
        </button>
      )}
      {sharing && home && <ShareHome home={home} onClose={() => setSharing(false)} />}
      {places.length > 0 && (
        <input
          type="search"
          value={q}
          onChange={(e) => {
            const shared = readShare(e.target.value)
            if (shared) return onShared(shared) // the iPhone way in: a link copied from Safari
            setQ(e.target.value)
          }}
          placeholder={t('search')}
        />
      )}
      {places.length === 0 && (
        <>
          <p className="hint">{t('noPlaces')}</p>
          <button className="btn primary big wide" data-tour="add" onClick={() => setEditing('new')}>
            <Icon name="plus" />
            {t('addPlace')}
          </button>
        </>
      )}
      {places.length > 0 && shown.length === 0 && <p className="hint">{t('noMatches')}</p>}
      {shown.length > 0 && (
        <ul className="group">
          {shown.map(({ p, i }) => (
            <li key={p.id} className="place-row">
              <button className="cell" onClick={() => setEditing(p)}>
                <span className="mini" style={{ '--c': friendColor(p.id) } as CSSProperties} aria-hidden="true">
                  {initial(p.name)}
                </span>
                <span className="grow">
                  <b>{p.name}</b>
                  <small>{p.address}</small>
                </span>
              </button>
              {!q && (
                <span className="reorder">
                  <button className="icon-btn flat" aria-label={t('moveUp', { name: p.name })} disabled={i === 0} onClick={() => move(i, -1)}>
                    <Icon name="up" size={20} />
                  </button>
                  <button className="icon-btn flat" aria-label={t('moveDown', { name: p.name })} disabled={i === places.length - 1} onClick={() => move(i, 1)}>
                    <Icon name="down" size={20} />
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
      )}

    </section>
  )
}
