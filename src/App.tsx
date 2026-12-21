import { useEffect, useState } from 'react'
import { endCar, sendToCar } from './core/car'
import { readShare } from './core/share'
import { loadHome, loadPlaces, loadPlan, markTourSeen, saveHome, savePlaces, savePlan, tourSeen, type Place, type Plan } from './core/store'
import { LangProvider, useLang } from './i18n'
import { AddShared } from './screens/AddShared'
import { Drive } from './screens/Drive'
import { Places } from './screens/Places'
import { PlanForm } from './screens/PlanForm'
import { leaveAt } from './core/times'
import { Result } from './screens/Result'
import { Tour, TourResult } from './screens/Tour'

type Screen = 'places' | 'plan' | 'result' | 'drive'
const TOUR_SCREENS: Screen[] = ['places', 'plan', 'result']

function Resume({ plan, onOpen }: { plan: Plan; onOpen: () => void }) {
  const { t } = useLang()
  const next = plan.stops[Math.min(Math.max(plan.step, 1), plan.stops.length - 1)]
  return (
    <div className="banner" role="group" aria-label={t(plan.driving ? 'tripOn' : 'tripReady')}>
      <span className="txt">
        <b>{t(plan.driving ? 'tripOn' : 'tripReady')}</b>
        <small>{plan.driving ? t('tripNext', { name: next.name }) : plan.stops[plan.stops.length - 1].name}</small>
      </span>
      <button className="btn" onClick={onOpen}>
        {t('resume')}
      </button>
    </div>
  )
}

function Shell() {
  const [places, setPlacesState] = useState(loadPlaces)
  // A plan older than 12 h is yesterday's trip: start fresh.
  const [plan, setPlanState] = useState(() => {
    const p = loadPlan()
    return p && Date.now() - p.leave < 12 * 3_600_000 ? p : null
  })
  // Resume drive mode after iOS kills the PWA while you're in Waze.
  const [screen, setScreen] = useState<Screen>(() => (plan?.driving ? 'drive' : plan ? 'result' : places.length ? 'plan' : 'places'))

  const [home, setHomeState] = useState(loadHome)
  // A friend's home, from the link in their QR code
  const [shared, setShared] = useState(() => readShare(location.hash))
  const [saved, setSaved] = useState('')
  // The tour starts for someone with nothing saved who hasn't seen it; "?" on Places replays it.
  const [tour, setTour] = useState<number | null>(() => (!tourSeen() && !places.length && !loadHome() && !plan && !readShare(location.hash) ? 0 : null))
  const [adding, setAdding] = useState(false) // the tour's last button opens the add-place form
  const [before, setBefore] = useState<Screen>(screen)

  useEffect(() => {
    const take = () => {
      const p = readShare(location.hash)
      if (!p) return
      setShared(p)
      history.replaceState(null, '', location.pathname + location.search) // a reload must not offer it again
    }
    take()
    addEventListener('hashchange', take)
    return () => removeEventListener('hashchange', take)
  }, [])

  const setPlaces = (p: Place[]) => (savePlaces(p), setPlacesState(p))
  const setHome = (p: Place | null) => (saveHome(p), setHomeState(p))
  // Every screen change is a history step, so the phone's back gesture returns to the screen you came from.
  const needsPlan = (s: Screen) => s === 'result' || s === 'drive'
  const go = (s: Screen) => {
    setSaved('')
    setAdding(false)
    if (s !== screen) history.pushState({ screen: s, idx: (history.state?.idx ?? 0) + 1 }, '')
    setScreen(s)
  }
  useEffect(() => {
    history.replaceState({ screen, idx: 0 }, '')
    const pop = (e: PopStateEvent) => {
      const s: Screen | undefined = e.state?.screen
      if (!s) return
      setSaved('')
      setAdding(false)
      setScreen(needsPlan(s) && !loadPlan() ? 'plan' : s)
    }
    addEventListener('popstate', pop)
    return () => removeEventListener('popstate', pop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // The arrow on Places: one step back if there is one (so the history stays clean), else to Plan.
  const back = () => (history.state?.idx > 0 ? history.back() : go('plan'))
  const tourTo = (n: number) => (setTour(n), setScreen(TOUR_SCREENS[n]))
  const resume = () => go(plan?.driving ? 'drive' : 'result')
  const closeTour = (addPlace: boolean) => {
    markTourSeen()
    setTour(null)
    setAdding(addPlace)
    setScreen(addPlace ? 'places' : before)
  }

  if (shared) {
    const exists = places.some((p) => p.id === shared.id)
    return (
      <main>
        <AddShared
          place={shared}
          exists={exists}
          onAdd={(p) => {
            setPlaces(exists ? places.map((x) => (x.id === p.id ? p : x)) : [...places, p])
            setShared(null)
            setSaved(p.name)
            setScreen('places')
          }}
          onCancel={() => setShared(null)}
        />
      </main>
    )
  }
  const setPlan = (p: Plan | null) => (savePlan(p), setPlanState(p))
  return (
    <>
      <main>
        {screen === 'places' && <Places key={adding ? 'adding' : 'places'} places={places} setPlaces={setPlaces} home={home} setHome={setHome} onShared={setShared} onBack={back} saved={saved} startAdding={adding} onTour={() => (setBefore(screen), tourTo(0))} />}
        {screen === 'plan' && (
          <PlanForm
            places={places}
            home={home}
            onPlanned={(p) => {
              setPlan(p)
              go('result')
            }}
            banner={plan && <Resume plan={plan} onOpen={resume} />}
            onPlaces={() => go('places')}
            onAddFriend={() => (go('places'), setAdding(true))}
          />
        )}
        {screen === 'result' && tour === 2 && <TourResult />}
        {screen === 'result' && tour !== 2 && plan && (
          <Result
            plan={plan}
            onDrive={() => {
              // You leave when you press Start: shift every ETA from plan time to now.
              const started = { ...leaveAt(plan, Date.now()), driving: true }
              sendToCar(started)
              setPlan(started)
              go('drive')
            }}
            onEdit={() => go('plan')}
          />
        )}
        {screen === 'drive' && plan && (
          <Drive
            plan={plan}
            setPlan={setPlan}
            onEnd={() => {
              endCar()
              setPlan(null)
              go('plan')
            }}
          />
        )}
      </main>
      {tour !== null && <Tour step={tour} onStep={tourTo} onClose={closeTour} firstPlace={!places.length} />}
    </>
  )
}

export default function App() {
  return (
    <LangProvider>
      <Shell />
    </LangProvider>
  )
}
