import * as Haptics from 'expo-haptics'
import { useKeepAwake } from 'expo-keep-awake'
import * as Location from 'expo-location'
import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Alert, AppState, Linking, Modal, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { initial } from '@shared/core/friends'
import { isAt } from '@shared/core/geo'
import { gmapsWebUrl, wazeUrl, type LatLon } from '@shared/core/links'
import { rebase } from '@shared/core/times'
import { hhmm, useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar, Btn, IconBtn } from '@/ui/kit'
import { NativeButton } from '@/ui/NativeButton'
import { colorOf, Mini } from '@/ui/StopList'

const COOLDOWN_MS = 60_000 // two stops in the same building must not both be skipped by one fix
const tel = (phone: string) => 'tel:' + phone.replace(/[^\d+]/g, '')
const open = (app: 'waze' | 'gmaps', s: LatLon) => Linking.openURL(app === 'waze' ? wazeUrl(s) : gmapsWebUrl(null, [s]))

export default function Drive() {
  const { t, plan, setPlan, dir } = useApp()
  useKeepAwake() // arrival detection needs the screen on
  const inset = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [arrived, setArrived] = useState('')
  const [asking, setAsking] = useState(false) // arrived at a stop with a phone: call or not, then move on
  const askingRef = useRef(false)
  const navOnReturn = useRef(false) // called from the prompt: open navigation once the phone app hands the screen back
  const lastAdvance = useRef(0)
  const planRef = useRef(plan)
  planRef.current = plan

  const end = () => {
    setPlan(null)
    router.replace('/')
  }
  const advance = (auto: boolean, nav = auto) => {
    const p = planRef.current
    if (!p) return
    const next = { ...p, times: rebase(p.times, p.step, Date.now()), step: p.step + 1 }
    lastAdvance.current = Date.now()
    setPlan(next)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    if (auto) {
      setArrived(t('arrivedAt', { name: p.stops[p.step].name }))
      setTimeout(() => setArrived(''), 4000)
      if (p.navApp && nav) open(p.navApp, next.stops[next.step])
    }
  }

  // Arrival detection: only while Stopwise is on screen.
  useEffect(() => {
    let sub: Location.LocationSubscription | undefined
    let gone = false
    Location.requestForegroundPermissionsAsync().then(async ({ status }) => {
      if (status !== 'granted' || gone) return // no GPS: manual "Picked up" still works
      sub = await Location.watchPositionAsync({ accuracy: Location.Accuracy.High, distanceInterval: 5 }, ({ coords }) => {
        const p = planRef.current
        if (!p || askingRef.current || p.step >= p.stops.length - 1 || Date.now() - lastAdvance.current < COOLDOWN_MS) return
        if (!isAt({ lat: coords.latitude, lon: coords.longitude, accuracy: coords.accuracy ?? 9999 }, p.stops[p.step])) return
        if (p.stops[p.step].phone) setAsking((askingRef.current = true))
        else advance(true)
      })
      if (gone) sub.remove()
    })
    return () => {
      gone = true
      sub?.remove()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Coming back from the phone app after a call: carry on to the navigation app.
  useEffect(() => {
    const l = AppState.addEventListener('change', (st) => {
      const p = planRef.current
      if (st === 'active' && navOnReturn.current && p?.navApp) open(p.navApp, p.stops[p.step])
      if (st === 'active') navOnReturn.current = false
    })
    return () => l.remove()
  }, [])

  if (!plan) return null
  const last = plan.stops.length - 1
  const s = plan.stops[plan.step]
  const c = colorOf(s)

  const answer = (called: boolean) => {
    setAsking((askingRef.current = false))
    navOnReturn.current = called
    if (called) Linking.openURL(tel(s.phone!))
    advance(true, !called)
  }
  const go = (app: 'waze' | 'gmaps') => {
    if (plan.navApp !== app) setPlan({ ...plan, navApp: app })
    open(app, s)
  }
  const confirmEnd = () =>
    Alert.alert(t('endQ'), undefined, [
      { text: t('keepGoing'), style: 'cancel' },
      { text: t('end'), style: 'destructive', onPress: end },
    ])

  return (
    <View style={[st.root, { paddingTop: inset.top + 8, paddingBottom: inset.bottom + 16 }]}>
      <View style={st.bar}>
        <View style={st.strip}>
          {plan.stops.slice(1).map((_, k) => {
            const n = plan.stops.length - 1
            const size = Math.max(18, Math.min(36, Math.floor((width - 40 - 44 - n * 6 - (n - 1) * 6) / n)))
            return (
              <View key={k} style={[st.stripItem, k > 0 && { flex: 1 }]}>
                {k > 0 && <View style={[st.link, k + 1 <= plan.step && { backgroundColor: C.ok }]} />}
                <Mini plan={plan} i={k + 1} size={size} room state={k + 1 < plan.step ? 'done' : k + 1 === plan.step ? 'cur' : undefined} />
              </View>
            )
          })}
        </View>
        {plan.step < last && <IconBtn icon="x" label={t('end')} onPress={confirmEnd} size={22} />}
      </View>
      {arrived !== '' && (
        <View style={st.toast}>
          <Icon name="check" size={20} color={C.bg} />
          <Text style={st.toastText}>{arrived}</Text>
        </View>
      )}
      <View style={st.hero}>
        <View style={[st.big, { backgroundColor: c }]}>{plan.step === last ? <Icon name="pin" size={86} color={C.bg} /> : <Text style={st.bigText}>{initial(s.name)}</Text>}</View>
        <Text style={st.kicker}>{plan.step === last ? t('finalStop') : t('pickingUp')}</Text>
        <Text style={st.next} numberOfLines={2} adjustsFontSizeToFit>{s.name}</Text>
        <Text style={st.eta}>{t('expected', { time: hhmm(plan.times[plan.step - 1]) })}</Text>
        {s.phone && plan.step < last && <Btn icon="phone" label={t('callName', { name: s.name })} onPress={() => Linking.openURL(tel(s.phone!))} />}
      </View>
      <View style={st.row}>
        <View style={{ flex: 1 }}><NativeButton kind="tonal" label={t('waze')} onPress={() => go('waze')} /></View>
        <View style={{ flex: 1 }}><NativeButton kind="tonal" label={t('gmaps')} onPress={() => go('gmaps')} /></View>
      </View>
      {plan.step < last ? (
        <Btn icon="check" label={t('pickedUp', { name: s.name })} color={c} kind="primary" onPress={() => advance(false)} style={{ minHeight: 68 }} />
      ) : (
        <Btn icon="check" label={t('done')} color={c} kind="primary" onPress={end} style={{ minHeight: 68 }} />
      )}
      {plan.step < last && <Text style={st.then}>{t('thenNext', { name: plan.stops[plan.step + 1].name, time: hhmm(plan.times[plan.step]) })}</Text>}
      {plan.step < last && <Text style={st.live}>{t('autoAdvance')}</Text>}

      <Modal visible={asking && !!s.phone} animationType="fade" onRequestClose={() => answer(false)}>
        <View style={[st.ask, dir, { backgroundColor: c, paddingTop: inset.top + 20, paddingBottom: inset.bottom + 20 }]}>
          <View style={st.toast}>
            <Icon name="check" size={20} color={C.bg} />
            <Text style={st.toastText}>{t('arrivedAt', { name: s.name })}</Text>
          </View>
          <Avatar id={s.id ?? s.name} name={s.name} size={120} />
          <Text style={st.askQ}>{t('callQ', { name: s.name })}</Text>
          <Text style={st.num}>{s.phone}</Text>
          <Btn icon="phone" label={t('callName', { name: s.name })} kind="primary" onPress={() => answer(true)} style={{ minHeight: 84, alignSelf: 'stretch' }} />
          <Btn label={t('skipCall')} onPress={() => answer(false)} style={{ minHeight: 64, alignSelf: 'stretch', backgroundColor: '#ffffff55' }} />
        </View>
      </Modal>
    </View>
  )
}

const st = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg, paddingHorizontal: 20, gap: 14 },
  bar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  strip: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  stripItem: { flexDirection: 'row', alignItems: 'center' },
  link: { flex: 1, minWidth: 6, height: 4, borderRadius: 2, backgroundColor: C.line },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  big: { width: 168, height: 168, borderRadius: 84, alignItems: 'center', justifyContent: 'center' },
  bigText: { color: C.bg, fontSize: 84, fontWeight: '700' },
  kicker: { color: C.soft, fontSize: 20 },
  next: { color: C.text, fontSize: 48, fontWeight: '800', textAlign: 'center' },
  eta: { color: C.soft, fontSize: 20, fontVariant: ['tabular-nums'] },
  row: { flexDirection: 'row', gap: 12 },
  then: { color: C.muted, fontSize: 16, textAlign: 'center' },
  live: { color: C.faint, fontSize: 14, textAlign: 'center' },
  toast: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'center', backgroundColor: C.ok, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  toastText: { color: C.bg, fontSize: 16, fontWeight: '700' },
  ask: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 18, paddingHorizontal: 24 },
  askQ: { color: C.bg, fontSize: 34, fontWeight: '800', textAlign: 'center' },
  num: { color: C.bg, fontSize: 22, writingDirection: 'ltr' },
})
