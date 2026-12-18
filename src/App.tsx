import { useEffect, useState } from 'react'
import { readShare } from './core/share'
import { loadHome, loadPlaces, loadPlan, saveHome, savePlaces, savePlan, type Place, type Plan } from './core/store'
import { Icon } from './icons'
import { LangProvider, useLang } from './i18n'
import { AddShared } from './screens/AddShared'
import { Drive } from './screens/Drive'
import { Places } from './screens/Places'
import { PlanForm } from './screens/PlanForm'
import { leaveAt } from './core/times'
import { Result } from './screens/Result'

type Screen = 'places' | 'plan' | 'result' | 'drive'

function Shell() {
  const { t } = useLang()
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
  const go = (s: Screen) => (setSaved(''), setScreen(s))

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
        {screen === 'places' && <Places places={places} setPlaces={setPlaces} home={home} setHome={setHome} onShared={setShared} saved={saved} />}
        {screen === 'plan' && (
          <PlanForm
            places={places}
            home={home}
            onPlanned={(p) => {
              setPlan(p)
              setScreen('result')
            }}
          />
        )}
        {screen === 'result' && plan && (
          <Result
            plan={plan}
            onDrive={() => {
              // You leave when you press Start: shift every ETA from plan time to now.
              setPlan({ ...leaveAt(plan, Date.now()), driving: true })
              setScreen('drive')
            }}
            onEdit={() => setScreen('plan')}
          />
        )}
        {screen === 'drive' && plan && (
          <Drive
            plan={plan}
            setPlan={setPlan}
            onEnd={() => {
              setPlan(null)
              setScreen('plan')
            }}
          />
        )}
      </main>
      {screen !== 'drive' && (
        <nav className="tabs">
          <button aria-current={screen === 'plan' || screen === 'result'} onClick={() => go(plan ? 'result' : 'plan')}>
            <Icon name="route" />
            {t('plan')}
          </button>
          <button aria-current={screen === 'places'} onClick={() => go('places')}>
            <Icon name="people" />
            {t('places')}
          </button>
        </nav>
      )}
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
