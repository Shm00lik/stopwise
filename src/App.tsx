import { useState } from 'react'
import { loadPlaces, loadPlan, savePlaces, savePlan, type Place, type Plan } from './core/store'
import { Icon } from './icons'
import { LangProvider, useLang } from './i18n'
import { Drive } from './screens/Drive'
import { Places } from './screens/Places'
import { PlanForm } from './screens/PlanForm'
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

  const setPlaces = (p: Place[]) => (savePlaces(p), setPlacesState(p))
  const setPlan = (p: Plan | null) => (savePlan(p), setPlanState(p))

  return (
    <>
      <main>
        {screen === 'places' && <Places places={places} setPlaces={setPlaces} />}
        {screen === 'plan' && (
          <PlanForm
            places={places}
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
              const shift = Date.now() - plan.leave
              setPlan({ ...plan, driving: true, leave: plan.leave + shift, times: plan.times.map((x) => x + shift) })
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
          <button aria-current={screen === 'plan' || screen === 'result'} onClick={() => setScreen(plan ? 'result' : 'plan')}>
            <Icon name="route" size={24} />
            {t('plan')}
          </button>
          <button aria-current={screen === 'places'} onClick={() => setScreen('places')}>
            <Icon name="pin" size={24} />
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
