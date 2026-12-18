import { useState, type CSSProperties } from 'react'
import { friendColor, initial } from '../core/friends'
import { shareLink } from '../core/share'
import type { Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { MapView } from '../MapView'

/** Someone's home arrived in a link (their QR code): show who and where, then add it to Places. */
export function AddShared({ place, exists, onAdd, onCancel }: { place: Place; exists: boolean; onAdd: (p: Place) => void; onCancel: () => void }) {
  const { t } = useLang()
  const [name, setName] = useState(place.name)
  const [copied, setCopied] = useState(false)
  // iOS opens scanned links in Safari, whose storage is not the home-screen app's: offer to carry the link over by hand.
  const inSafari = (navigator as { standalone?: boolean }).standalone === false

  return (
    <section className="screen">
      <div className="gift">
        <span className="bigface" style={{ '--c': friendColor(place.id) } as CSSProperties} aria-hidden="true">
          {initial(name || place.name)}
        </span>
        <h1>{t('addShared', { name: place.name })}</h1>
        {place.address && <p>{place.address}</p>}
      </div>
      <MapView className="map rounded" points={[place]} />
      <label className="field">
        <span>{t('name')}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="stack">
        <button className="btn primary big wide" disabled={!name.trim()} onClick={() => onAdd({ ...place, name: name.trim() })}>
          <Icon name={exists ? 'check' : 'plus'} />
          {exists ? t('updateAddress') : t('addToPlaces')}
        </button>
        <button className="btn ghost" onClick={onCancel}>
          {t('notNow')}
        </button>
      </div>
      {inSafari && (
        <div className="note">
          <Icon name="share" size={20} />
          <span>
            {t('inSafari')}{' '}
            <button className="link" onClick={() => navigator.clipboard?.writeText(shareLink(location.href, place)).then(() => setCopied(true))}>
              {copied ? t('linkCopied') : t('copyLink')}
            </button>
          </span>
        </div>
      )}
    </section>
  )
}
