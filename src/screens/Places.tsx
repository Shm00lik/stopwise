import { useState, type CSSProperties } from 'react'
import { friendColor, initial } from '../core/friends'
import { readShare } from '../core/share'
import { exportJson, parseImport, type Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { PlaceEditor } from './PlaceEditor'
import { ShareHome } from './ShareHome'

export const matches = (p: Place, q: string) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase())

async function exportFile(places: Place[]) {
  const file = new File([exportJson(places)], 'stopwise-places.json', { type: 'application/json' })
  // iOS: the share sheet lets you "Save to Files"; desktop browsers just download.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      return await navigator.share({ files: [file] })
    } catch {
      return // user closed the share sheet
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 10_000)
}

export function Places({
  places,
  setPlaces,
  home,
  setHome,
  onShared,
  saved,
}: {
  places: Place[]
  setPlaces: (p: Place[]) => void
  home: Place | null
  setHome: (p: Place | null) => void
  onShared: (p: Place) => void // a share link pasted into search
  saved?: string // name of a place just added from a link
}) {
  const { t, lang, setLang } = useLang()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Place | 'new' | 'home' | null>(null)
  const [sharing, setSharing] = useState(false)

  if (editing === 'home') {
    return (
      <PlaceEditor
        place={home}
        near={places[0]}
        title={t('myHome')}
        namePh={t('homeNamePh')}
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

  const importFile = async (f: File | undefined) => {
    if (!f) return
    try {
      const incoming = parseImport(await f.text())
      if (confirm(t('importReplace', { n: places.length, m: incoming.length }))) setPlaces(incoming)
    } catch {
      alert(t('importBad'))
    }
  }

  return (
    <section className="screen">
      <div className="top">
        <h1>{t('places')}</h1>
        <button className="icon-btn accent" aria-label={t('addPlace')} onClick={() => setEditing('new')}>
          <Icon name="plus" />
        </button>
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
          <button className="btn primary big wide" onClick={() => setEditing('new')}>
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

      <div>
        <h2>{t('settings')}</h2>
        <ul className="group">
          <li>
            <button className="cell" onClick={() => setLang(lang === 'he' ? 'en' : 'he')}>
              <span className="lead"><Icon name="globe" /></span>
              <span className="grow"><b>{t('language')}</b></span>
            </button>
          </li>
          <li>
            <button className="cell" disabled={!places.length} onClick={() => exportFile(places)}>
              <span className="lead"><Icon name="share" /></span>
              <span className="grow"><b>{t('export')}</b></span>
            </button>
          </li>
          <li>
            <label className="cell">
              <span className="lead"><Icon name="download" /></span>
              <span className="grow"><b>{t('import')}</b></span>
              <input
                type="file"
                accept=".json,application/json"
                hidden
                onChange={(e) => {
                  importFile(e.target.files?.[0])
                  e.target.value = ''
                }}
              />
            </label>
          </li>
        </ul>
      </div>
    </section>
  )
}
