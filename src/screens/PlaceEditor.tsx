import { useEffect, useState } from 'react'
import { missingNumber, searchAddress, type Hit } from '../core/photon'
import { PHONE } from '../core/share'
import type { Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'
import { MapView } from '../MapView'
import { here } from './PlanForm'

export function PlaceEditor({
  place,
  near,
  onSave,
  onDelete,
  onCancel,
  title,
  namePh,
  isHome,
}: {
  place: Place | null
  title?: string
  namePh?: string
  isHome?: boolean // its phone travels in the QR code, and iOS may autofill the owner's own number
  near?: { lat: number; lon: number }
  onSave: (p: Place) => void
  onDelete?: () => void
  onCancel: () => void
}) {
  const { t, lang } = useLang()
  const [name, setName] = useState(place?.name ?? '')
  const [address, setAddress] = useState(place?.address ?? '')
  const [phone, setPhone] = useState(place?.phone ?? '')
  const [pos, setPos] = useState(place ? { lat: place.lat, lon: place.lon } : null)
  const badPhone = phone.trim() !== '' && !PHONE.test(phone.trim())
  const [fitKey, setFitKey] = useState('initial')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [msg, setMsg] = useState('')
  const [typed, setTyped] = useState(false)
  const [noNumber, setNoNumber] = useState('')
  const [locating, setLocating] = useState(false)
  const [asking, setAsking] = useState<false | 'open' | 'closing'>(false)
  // Slide the sheet back down before unmounting; with reduced motion there is no animation to wait for.
  const closeSheet = () => setAsking(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? false : 'closing')

  useEffect(() => {
    if (!typed || address.trim().length < 3) return setHits(null)
    let live = true
    const id = setTimeout(() => {
      searchAddress(address, lang, near)
        .then((h) => {
          if (!live) return
          setHits(h)
          setMsg(h.length ? '' : t('noResults'))
        })
        .catch(() => live && setMsg(t('searchFailed')))
    }, 400) // Photon fair use: wait for typing to pause
    return () => {
      live = false
      clearTimeout(id)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, typed])

  const moveTo = (p: { lat: number; lon: number }, key: string) => {
    setPos(p)
    setFitKey(key)
  }

  const pick = (h: Hit) => {
    const n = missingNumber(address, h)
    // Keep the typed house number in the saved address even when the map only knows the street.
    setAddress(n ? address.trim() : h.label)
    setNoNumber(n ?? '')
    moveTo({ lat: h.lat, lon: h.lon }, h.label + h.lat + h.lon)
    setHits(null)
    setTyped(false)
  }

  const useHere = async () => {
    setLocating(true)
    try {
      const { coords } = await here()
      moveTo({ lat: coords.latitude, lon: coords.longitude }, 'here' + coords.latitude)
      setNoNumber('')
    } catch {
      setMsg(t('locDenied'))
    } finally {
      setLocating(false)
    }
  }

  return (
    <section className="screen">
      <div className="top">
        <button className="btn ghost" onClick={onCancel}>
          {t('cancel')}
        </button>
        <button
          className="btn save"
          disabled={!name.trim() || !pos || badPhone}
          onClick={() =>
            pos && onSave({ id: place?.id ?? crypto.randomUUID(), name: name.trim(), address: address.trim(), ...pos, ...(phone.trim() ? { phone: phone.trim() } : {}) })
          }
        >
          {t('save')}
        </button>
      </div>
      <h1>{title ?? (place ? t('editPlace') : t('addPlace'))}</h1>
      <label className="field">
        <span>{t('name')}</span>
        <input value={name} onChange={(e) => setName(e.target.value)} placeholder={namePh ?? t('namePh')} autoFocus={!place} />
      </label>
      <label className="field">
        <span>{t('phone')}</span>
        <input type="tel" inputMode="tel" dir="ltr" autoComplete={isHome ? 'tel' : 'off'} value={phone} onChange={(e) => setPhone(e.target.value)} />
      </label>
      <p className={badPhone ? 'error' : 'hint'}>{badPhone ? t('badPhone') : t(isHome ? 'homePhoneHint' : 'phoneHint')}</p>
      <label className="field">
        <span>{t('address')}</span>
        <input
          type="search"
          enterKeyHint="search"
          value={address}
          placeholder={t('addressPh')}
          onChange={(e) => {
            setAddress(e.target.value)
            setTyped(true)
            setMsg('')
          }}
        />
      </label>
      {hits && hits.length > 0 && (
        <ul className="group hits" role="listbox">
          {hits.map((h, i) => (
            <li key={i}>
              <button type="button" className="cell" onClick={() => pick(h)}>
                <span className="lead">
                  <Icon name="pin" size={20} />
                </span>
                <span className="grow">{h.label}</span>
                {missingNumber(address, h) && <em>{t('street')}</em>}
              </button>
            </li>
          ))}
        </ul>
      )}
      {msg && <p className="hint">{msg}</p>}
      <button className="btn" disabled={locating} onClick={useHere}>
        <Icon name="locate" />
        {locating ? t('locating') : t('useHere')}
      </button>
      {noNumber && (
        <p className="note">
          <Icon name="pin" size={20} />
          <span>{t('noNumber', { n: noNumber })}</span>
        </p>
      )}
      {pos && (
        <>
          <MapView className="map rounded" points={[pos]} onDrag={setPos} fitKey={fitKey} />
          {!noNumber && <p className="hint">{t('pinHint')}</p>}
        </>
      )}
      {onDelete && (
        <button className="btn danger" onClick={() => setAsking('open')}>
          {t('delete')}
        </button>
      )}
      {asking && onDelete && (
        // iOS-style action sheet: a tap on the dimmed backdrop or Escape cancels
        <div className={asking === 'closing' ? 'scrim closing' : 'scrim'} onClick={closeSheet} onKeyDown={(e) => e.key === 'Escape' && closeSheet()}>
          <div
            className="action-sheet"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="del-msg"
            onClick={(e) => e.stopPropagation()}
            onAnimationEnd={(e) => asking === 'closing' && e.target === e.currentTarget && setAsking(false)}
          >
            <div className="action-group">
              <p id="del-msg">{t('confirmDelete', { name: place!.name })}</p>
              <button className="danger" onClick={onDelete}>
                {t('deleteName', { name: place!.name })}
              </button>
            </div>
            <button className="action-cancel" autoFocus onClick={closeSheet}>
              {t('cancel')}
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
