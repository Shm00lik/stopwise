import { useState } from 'react'
import { exportJson, parseImport, type Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { applyTheme, getTheme } from '../theme'
import { PlaceEditor } from './PlaceEditor'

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

export function Places({ places, setPlaces }: { places: Place[]; setPlaces: (p: Place[]) => void }) {
  const { t, lang, setLang } = useLang()
  const [q, setQ] = useState('')
  const [editing, setEditing] = useState<Place | 'new' | null>(null)
  const [theme, setTheme] = useState(getTheme)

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
      {places.length > 0 && <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('search')} />}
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
            <label className="cell">
              <span className="lead"><Icon name="moon" /></span>
              <span className="grow"><b>{t('appearance')}</b></span>
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={theme === 'dark'}
                onChange={(e) => {
                  const next = e.target.checked ? 'dark' : 'light'
                  applyTheme(next)
                  setTheme(next)
                }}
              />
            </label>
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
