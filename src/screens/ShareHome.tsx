import { useLayoutEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { encode } from 'uqr'
import { shareLink } from '../core/share'
import { project, rubberband, springAt } from '../core/spring'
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
  const sheet = useRef<HTMLDivElement>(null)
  const dim = useRef<HTMLDivElement>(null)
  const y = useRef(0) // the sheet's live offset in px: every motion starts from here, so nothing ever jumps
  const frame = useRef(0)
  const drag = useRef<{ from: number; at: number; live: boolean; moves: { y: number; t: number }[] } | null>(null)
  const link = shareLink(location.href, home)

  const height = () => sheet.current?.offsetHeight ?? 0
  const place = (v: number) => {
    y.current = v
    sheet.current!.style.transform = `translateY(${v}px)`
    dim.current!.style.opacity = String(Math.max(0, Math.min(1, 1 - v / (height() || 1)))) // the backdrop follows the sheet
  }
  // A critically damped spring from the live position and speed; a new grab or target simply replaces it.
  const springTo = (target: number, v0: number, done?: () => void) => {
    cancelAnimationFrame(frame.current)
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return place(target), done?.()
    const x0 = y.current
    const start = performance.now()
    const tick = (now: number) => {
      const { x, v } = springAt(x0, v0, target, 0.35, (now - start) / 1000)
      if (Math.abs(x - target) < 0.5 && Math.abs(v) < 10) return place(target), done?.()
      place(x)
      frame.current = requestAnimationFrame(tick)
    }
    frame.current = requestAnimationFrame(tick)
  }
  const close = (v0 = 0) => springTo(height(), v0, onClose) // leaves the way it came: down

  useLayoutEffect(() => {
    place(height()) // start below the screen, before the first paint
    springTo(0, 0)
    return () => (cancelAnimationFrame(frame.current), stop.current())
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Drag anywhere on the sheet. A touch is a tap until it moves 8 px (so the buttons still work); from then the sheet
  // tracks the finger 1:1 from wherever it is, even mid-animation, and the tap that started it no longer counts.
  const dragged = useRef(false)
  const stop = useRef(() => {}) // removes the window listeners of the drag in progress
  const down = (e: ReactPointerEvent) => {
    dragged.current = false
    drag.current = { from: e.clientY, at: 0, live: false, moves: [] }
    // Follow the pointer on the whole window: a mouse let go off the sheet must still end the drag.
    addEventListener('pointermove', pull)
    addEventListener('pointerup', release)
    addEventListener('pointercancel', release)
    stop.current = () => {
      removeEventListener('pointermove', pull)
      removeEventListener('pointerup', release)
      removeEventListener('pointercancel', release)
    }
  }
  const pull = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    if (!d.live) {
      if (Math.abs(e.clientY - d.from) < 8) return
      d.live = dragged.current = true
      cancelAnimationFrame(frame.current) // catch it where it is
      d.at = y.current // from the touch-down point: the first 8 px count too, so the sheet catches up to the finger
    }
    const raw = d.at + e.clientY - d.from
    place(raw < 0 ? rubberband(raw, 60) : raw) // up past the top: resist hard, never more than 60 px, instead of a dead stop
    d.moves = [...d.moves.filter((m) => e.timeStamp - m.t < 100), { y: e.clientY, t: e.timeStamp }]
  }
  const release = (e: PointerEvent) => {
    const d = drag.current
    drag.current = null
    stop.current()
    if (!d?.live) return // a tap: leave it to the button under the finger
    const first = d.moves.find((m) => e.timeStamp - m.t < 100) ?? { y: e.clientY, t: e.timeStamp }
    const v = e.timeStamp > first.t ? ((e.clientY - first.y) / (e.timeStamp - first.t)) * 1000 : 0 // px/s over the last 100 ms
    // Where would this flick land? Close if past a third of the sheet, carrying the finger's speed either way.
    if (y.current + project(v) > height() / 3) close(Math.max(v, 0))
    else springTo(0, v)
  }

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
      <div ref={dim} className="dim" onClick={() => close()} />
      <div
        ref={sheet}
        className="sheet"
        style={{ transform: 'translateY(100%)' }}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-title"
        onPointerDown={down}
        onClickCapture={(e) => dragged.current && (e.preventDefault(), e.stopPropagation())} // a drag that began on a button is not a press
      >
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
          <button className="btn" onClick={() => close()}>
            {t('close')}
          </button>
        </div>
      </div>
    </>
  )
}
