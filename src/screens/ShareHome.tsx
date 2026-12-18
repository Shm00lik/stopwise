import { useState } from 'react'
import { encode } from 'uqr'
import { shareLink } from '../core/share'
import type { Place } from '../core/store'
import { useLang } from '../i18n'
import { Icon } from '../icons'

/** A QR code is a grid of dark squares: one SVG path, crisp at any size. */
function Qr({ text }: { text: string }) {
  const { data, size } = encode(text, { ecc: 'H' }) // high error correction: the house in the middle hides some squares
  const d = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return (
    <svg className="qr-code" viewBox={`-2 -2 ${size + 4} ${size + 4}`} role="img" aria-label="QR" shapeRendering="crispEdges">
      <path d={d} fill="currentColor" />
    </svg>
  )
}

export function ShareHome({ home, onClose }: { home: Place; onClose: () => void }) {
  const { t } = useLang()
  const [copied, setCopied] = useState(false)
  const link = shareLink(location.href, home)

  const send = async () => {
    if (navigator.share) {
      try {
        return await navigator.share({ title: t('homeOf', { name: home.name }), url: link })
      } catch {
        return // user closed the share sheet
      }
    }
    await navigator.clipboard?.writeText(link)
    setCopied(true)
  }

  return (
    <>
      <div className="dim" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="share-title">
        <div className="grab" />
        <h3 id="share-title">{t('homeOf', { name: home.name })}</h3>
        <p>{t('scanHint')}</p>
        <div className="qr">
          <Qr text={link} />
          <span className="qr-logo"><Icon name="home" size={26} /></span>
        </div>
        <div className="row">
          <button className="btn" onClick={send}>
            <Icon name="share" size={20} />
            {copied ? t('linkCopied') : t('sendLink')}
          </button>
          <button className="btn" onClick={onClose}>
            {t('close')}
          </button>
        </div>
      </div>
    </>
  )
}
