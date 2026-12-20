import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { Plan } from '../core/store'
import { useLang, type Key } from '../i18n'
import { Result } from './Result'

export const TOUR_STEPS = 3
const TARGET = ['add', 'plan', 'drive'] as const
const COPY: [Key, Key][] = [['tour1Title', 'tour1Body'], ['tour2Title', 'tour2Body'], ['tour3Title', 'tour3Body']]
const PAD = 8

type Box = { x: number; y: number; w: number; h: number }

/** The box around everything on screen marked data-tour="<name>". */
function measure(name: string): Box | null {
  const els = [...document.querySelectorAll<HTMLElement>(`[data-tour="${name}"]`)]
  if (!els.length) return null
  const rs = els.map((e) => e.getBoundingClientRect())
  const x = Math.min(...rs.map((r) => r.left)) - PAD
  const y = Math.min(...rs.map((r) => r.top)) - PAD
  return { x, y, w: Math.max(...rs.map((r) => r.right)) + PAD - x, h: Math.max(...rs.map((r) => r.bottom)) + PAD - y }
}

/** First-run tour: a card over the real screen, with one thing outlined. The screens are switched by the parent. */
export function Tour({ step, onStep, onClose, firstPlace }: { step: number; onStep: (n: number) => void; onClose: (addPlace: boolean) => void; firstPlace: boolean }) {
  const { t } = useLang()
  const [box, setBox] = useState<Box | null>(null)
  const next = useRef<HTMLButtonElement>(null)
  const root = useRef<HTMLDivElement>(null)
  const last = step === TOUR_STEPS - 1

  // No scrolling while the tour is up: the outline is measured at scroll 0 and must stay on its target.
  useEffect(() => {
    const el = root.current
    const stop = (e: Event) => e.preventDefault()
    document.documentElement.classList.add('tour-lock')
    el?.addEventListener('touchmove', stop, { passive: false }) // non-passive, or iOS still rubber-bands the page behind
    el?.addEventListener('wheel', stop, { passive: false })
    return () => {
      document.documentElement.classList.remove('tour-lock')
      el?.removeEventListener('touchmove', stop)
      el?.removeEventListener('wheel', stop)
    }
  }, [])
  useLayoutEffect(() => scrollTo(0, 0), [step]) // declared before the measuring effect, so that one sees scroll 0

  useLayoutEffect(() => {
    const update = () => setBox(measure(TARGET[step]))
    update()
    const late = setTimeout(update, 350) // the Result's map and the screen swap settle after the first paint
    addEventListener('resize', update)
    return () => (clearTimeout(late), removeEventListener('resize', update))
  }, [step])

  useEffect(() => next.current?.focus(), [step])
  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && onClose(false)
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [onClose])

  const low = box ? box.y > innerHeight * 0.55 : false // a target low on the screen puts the card high, over the map
  const [title, body] = COPY[step]
  return (
    <div className="tour" ref={root} role="dialog" aria-modal="true" aria-label={t(title)}>
      {box ? <div className="tour-spot" style={{ left: box.x, top: box.y, width: box.w, height: box.h }} /> : <div className="tour-shade" />}
      <div className={`tour-card ${low ? 'high' : ''}`} key={step}>
        <h3>{t(title)}</h3>
        <p>{t(body)}</p>
        <div className="tour-foot">
          {last ? <span /> : <button className="tour-skip" onClick={() => onClose(false)}>{t('tourSkip')}</button>}
          <span className="tour-dots" role="img" aria-label={t('tourStepOf', { n: step + 1, total: TOUR_STEPS })}>
            {Array.from({ length: TOUR_STEPS }, (_, i) => <i key={i} className={i === step ? 'on' : ''} />)}
          </span>
          <button ref={next} className="tour-next" onClick={() => (last ? onClose(firstPlace) : onStep(step + 1))}>
            {last ? (firstPlace ? t('tourFirstPlace') : t('tourDone')) : t('tourNext')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** Step 3's backdrop: an example trip on the real Result screen. It is never saved, and the tour's scrim stops every tap. */
export function TourResult() {
  const { t } = useLang()
  const [plan] = useState<Plan>(() => {
    const now = Date.now()
    const stops = [
      { name: t('hereName'), lat: 32.07, lon: 34.77 },
      { id: 'demo-a', name: t('demoA'), lat: 32.079, lon: 34.774 },
      { id: 'demo-b', name: t('demoB'), lat: 32.082, lon: 34.7815 },
      { id: 'demo-c', name: t('demoC'), lat: 32.0835, lon: 34.813 },
      { id: 'demo-d', name: t('demoDest'), lat: 32.142, lon: 34.806 },
    ]
    const legsS = [420, 300, 660, 780]
    let at = now
    return { stops, legsS, distM: 21000, geometry: stops.map((s) => [s.lat, s.lon]), leave: now, times: legsS.map((l) => (at += l * 1000)), step: 1, fromHere: true }
  })
  return <Result plan={plan} onDrive={() => {}} onEdit={() => {}} />
}
