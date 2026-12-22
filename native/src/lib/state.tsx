import AsyncStorage from '@react-native-async-storage/async-storage'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { keepRules, type Place, type Plan, type Trip } from '@shared/core/types'
import { samplePlaces } from '@shared/samplePlaces'
import { en, he, type Key } from '@shared/strings'

// Same keys as the website, so the data model is one thing.
const K = { home: 'stopwise.home', places: 'stopwise.places', trip: 'stopwise.lastTrip', plan: 'stopwise.activePlan', tour: 'stopwise.tour', recent: 'stopwise.recentDests', lang: 'stopwise.lang' }

export type Lang = 'he' | 'en'
type T = (key: Key, vars?: Record<string, string | number>) => string
const dicts = { en, he }

export const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })

type Ctx = {
  lang: Lang
  setLang: (l: Lang) => void
  t: T
  dir: { direction: 'rtl' | 'ltr' } // Yoga mirrors a whole subtree from this style, so Hebrew is right-to-left whatever the phone's language
  places: Place[]
  setPlaces: (p: Place[]) => void
  home: Place | null
  setHome: (p: Place | null) => void
  plan: Plan | null
  setPlan: (p: Plan | null) => void
  trip: Trip | null
  saveTrip: (t: Trip) => void
  recent: string[]
  pushRecent: (id: string) => void
  tour: number | null // the step on screen, or null
  setTour: (n: number | null) => void
}
const C = createContext<Ctx>(null!)
export const useApp = () => useContext(C)
export const useLang = () => useApp()

const put = (key: string, v: unknown) => (v == null ? AsyncStorage.removeItem(key) : AsyncStorage.setItem(key, JSON.stringify(v)))
const parse = <T,>(s: string | null | undefined): T | null => {
  try {
    return s ? (JSON.parse(s) as T) : null
  } catch {
    return null
  }
}

export function AppProvider({ children, onReady }: { children: ReactNode; onReady: () => void }) {
  const [ready, setReady] = useState(false)
  const [lang, setLangState] = useState<Lang>('en')
  const [places, setPlacesState] = useState<Place[]>([])
  const [home, setHomeState] = useState<Place | null>(null)
  const [plan, setPlanState] = useState<Plan | null>(null)
  const [trip, setTrip] = useState<Trip | null>(null)
  const [recent, setRecent] = useState<string[]>([])
  const [tour, setTour] = useState<number | null>(null)
  const tourDone = useRef(false)

  useEffect(() => {
    AsyncStorage.multiGet(Object.values(K)).then((rows) => {
      const v = Object.fromEntries(rows) as Record<string, string | null>
      // Phone-testing builds (EXPO_PUBLIC_SAMPLE_PLACES=1) start with example places, only when nothing is saved.
      const seeded = v[K.places] == null && !!process.env.EXPO_PUBLIC_SAMPLE_PLACES
      const ps = seeded ? samplePlaces : (parse<Place[]>(v[K.places]) ?? [])
      if (seeded) put(K.places, ps)
      const hm = parse<Place>(v[K.home])
      // A plan older than 12 h is yesterday's trip: start fresh.
      const pl = parse<Plan>(v[K.plan])
      const live = pl && Date.now() - pl.leave < 12 * 3_600_000 ? pl : null
      const stored = parse<Lang>(v[K.lang])
      const l: Lang = stored ?? (Intl.DateTimeFormat().resolvedOptions().locale.startsWith('he') ? 'he' : 'en')
      const tr = parse<Trip>(v[K.trip])
      const ids = new Set(ps.map((p) => p.id).concat(hm ? [hm.id] : []))
      setLangState(l)
      setPlacesState(ps)
      setHomeState(hm)
      setPlanState(live)
      setRecent(parse<string[]>(v[K.recent]) ?? [])
      setTrip(
        tr && {
          startId: ids.has(tr.startId) ? tr.startId : 'here',
          pickupIds: tr.pickupIds.filter((id) => ids.has(id)),
          destId: ids.has(tr.destId) ? tr.destId : '',
          rules: keepRules(tr.rules, tr.pickupIds.filter((id) => ids.has(id))),
        },
      )
      // The tour starts once, for someone with nothing saved.
      if (v[K.tour] == null && !ps.length && !hm && !live) setTour(0)
      tourDone.current = v[K.tour] != null
      setReady(true)
      onReady()
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const value = useMemo<Ctx>(
    () => ({
      lang,
      setLang: (l) => {
        setLangState(l)
        put(K.lang, l)
      },
      dir: { direction: lang === 'he' ? 'rtl' : 'ltr' },
      t: (key, vars) => dicts[lang][key].replace(/\{(\w+)\}/g, (_, v: string) => String(vars?.[v] ?? `{${v}}`)),
      places,
      setPlaces: (p) => (put(K.places, p), setPlacesState(p)),
      home,
      setHome: (p) => (put(K.home, p), setHomeState(p)),
      plan,
      setPlan: (p) => (put(K.plan, p), setPlanState(p)),
      trip,
      saveTrip: (t) => (put(K.trip, t), setTrip(t)),
      recent,
      pushRecent: (id) => {
        const next = [id, ...recent.filter((x) => x !== id)].slice(0, 3)
        put(K.recent, next)
        setRecent(next)
      },
      tour,
      setTour: (n) => {
        if (n === null && !tourDone.current) (tourDone.current = true), AsyncStorage.setItem(K.tour, '1')
        setTour(n)
      },
    }),
    [lang, places, home, plan, trip, recent, tour],
  )
  return ready ? <C.Provider value={value}>{children}</C.Provider> : null
}
