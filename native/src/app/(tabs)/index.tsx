import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View, type ScrollViewInstance, type TextInputInstance } from 'react-native'
import { friendColor } from '@shared/core/friends'
import { NetError } from '@shared/core/net'
import { MAX_PICKUPS, obeys, type Rule } from '@shared/core/optimize'
import { NoRouteError, planTrip, RulesError } from '@shared/core/plan'
import { keepRules, type Place, type Stop, type Trip } from '@shared/core/types'
import { here } from '@/lib/here'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar, Btn, Hint, IconBtn } from '@/ui/kit'
import { Pick } from '@/ui/Pick'
import { Spot } from '@/ui/Spot'
import { Screen, useKeyboardOpen } from '@/ui/Screen'
import { Resume } from '@/ui/Resume'

const matches = (p: Place, q: string) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase())

export default function PlanForm() {
  const { t, places, home, plan, trip: saved, saveTrip, setPlan } = useApp()
  // Your home can be the start or the destination, never a pickup; its name is yours, so it shows as "My home".
  const ends = home && !places.some((p) => p.id === home.id) ? [{ ...home, name: t('myHome') }, ...places] : places
  const [trip, setTrip] = useState<Trip>(() => saved ?? { startId: 'here', pickupIds: [], destId: '' })
  const [q, setQ] = useState('')
  const scroll = useRef<ScrollViewInstance>(null)
  const searchY = useRef(0)
  const searching = useRef(false)
  const input = useRef<TextInputInstance>(null)
  const keyboard = useKeyboardOpen()
  // Once the keyboard is up, put the search field at the top so the friends under it stay in view.
  useEffect(() => {
    if (keyboard && searching.current) setTimeout(() => scroll.current?.scrollTo({ y: searchY.current - 64, animated: false }), 100)
  }, [keyboard])
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const [rulesOpen, setRulesOpen] = useState(() => !!trip.rules?.length)
  const [draft, setDraft] = useState({ a: '', kind: 'first', b: '' })
  const byId = (id: string) => ends.find((p) => p.id === id) ?? { id, name: '?', address: '', lat: 0, lon: 0 }
  const set = (patch: Partial<Trip>) => {
    const next = { ...trip, ...patch }
    setTrip({ ...next, rules: keepRules(next.rules, next.pickupIds) })
  }
  const pair = draft.kind === 'before' || draft.kind === 'after'
  const addRule = () => {
    const r: Rule =
      draft.kind === 'after' ? { kind: 'before', a: draft.b, b: draft.a }
      : pair ? { kind: 'before', a: draft.a, b: draft.b }
      : { kind: draft.kind as Rule['kind'], a: draft.a }
    set({ rules: [...(trip.rules ?? []), r] })
    setDraft({ ...draft, a: '', b: '' })
  }
  const ruleText = (r: Rule) => [byId(r.a).name, t(r.kind as 'first'), r.b ? byId(r.b).name : ''].join(' ').trim()
  const stop = (p: Place): Stop => ({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, phone: p.phone })
  const toggle = (id: string) => {
    if (keyboard) setTimeout(() => input.current?.focus(), 0) // picking a friend must not close the keyboard
    set({ pickupIds: trip.pickupIds.includes(id) ? trip.pickupIds.filter((x) => x !== id) : [...trip.pickupIds, id] })
    setQ('')
  }
  const setDest = (id: string) => set({ destId: id, pickupIds: trip.pickupIds.filter((x) => x !== id), startId: trip.startId === id ? 'here' : trip.startId })

  const go = async () => {
    setErr('')
    saveTrip(trip)
    try {
      let start: Stop
      if (trip.startId === 'here') {
        setBusy(t('locating'))
        try {
          const c = await here()
          start = { name: t('hereName'), lat: c.latitude, lon: c.longitude }
        } catch {
          setTrip({ ...trip, startId: ends.find((p) => p.id !== trip.destId && !trip.pickupIds.includes(p.id))?.id ?? 'here' })
          return setErr(t('locDenied'))
        }
      } else start = stop(byId(trip.startId) as Place)
      setBusy(t('planning'))
      const p = await planTrip(start, trip.pickupIds.map((id) => stop(byId(id) as Place)), stop(byId(trip.destId) as Place), new Date(), obeys(trip.rules ?? [], trip.pickupIds))
      setPlan({ fromHere: trip.startId === 'here', ...p })
      router.push('/result')
    } catch (e) {
      if (e instanceof RulesError) setErr(t('rulesConflict'))
      else if (e instanceof NoRouteError) setErr(t('noRoute', { from: e.from, to: e.to }))
      else if (e instanceof NetError) setErr(t(e.kind === 'offline' ? 'offline' : 'serverDown'))
      else setErr(t('error', { msg: String(e) }))
    } finally {
      setBusy('')
    }
  }

  const full = trip.pickupIds.length >= MAX_PICKUPS
  const shown = places.filter((p) => matches(p, q))
  const n = trip.pickupIds.length
  const opts = (skip?: string) => ends.map((p) => ({ value: p.id, label: p.name, id: p.id, disabled: p.id === skip }))

  return (
    <Screen
      scroll={scroll}
      roomForKeyboard
      footer={
        <Spot id="plan"><Btn
          kind="primary"
          icon={busy ? undefined : 'route'}
          disabled={!trip.destId || !!busy}
          label={busy || (err ? t('retry') : !trip.destId ? t('pickDest') : n === 0 ? t('planBtn') : n === 1 ? t('planBtn1') : t('planBtnN', { n }))}
          onPress={go}
        /></Spot>
      }
    >
      {plan && <Resume plan={plan} />}
      <View style={s.top}>
        <Text style={s.h1} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{plan ? t('newTrip') : t('planTitle')}</Text>
      </View>
      <View style={{ gap: 8 }}>
        <Spot id="start"><Pick kind="start" label={t('start')} value={trip.startId} placeholder={t('here')} options={[{ value: 'here', label: t('here') }, ...opts(trip.destId)]} onChange={(v) => set({ startId: v, pickupIds: trip.pickupIds.filter((id) => id !== v) })} /></Spot>
        <View style={s.who}>
          <Text style={s.whoLabel}>{t('pickups')}</Text>
          {n ? (
            <View style={s.minis}>
              {trip.pickupIds.map((id) => (
                <Pressable key={id} accessibilityRole="button" accessibilityLabel={t('removePickup', { name: byId(id).name })} onPress={() => toggle(id)}>
                  <Avatar id={id} name={byId(id).name} size={40} />
                </Pressable>
              ))}
              {n > 1 && <Text style={s.auto}>{t('autoOrder')}</Text>}
            </View>
          ) : (
            <Text style={s.empty}>{t('pickHint')}</Text>
          )}
        </View>
        <Spot id="dest"><Pick kind="dest" label={t('destination')} value={trip.destId} placeholder={t('choose')} options={opts()} onChange={setDest} /></Spot>
      </View>
      {places.length > 0 && (
        <View onLayout={(e) => (searchY.current = e.nativeEvent.layout.y)}>
          <TextInput ref={input} style={s.input} value={q} onChangeText={setQ} placeholder={t('search')} placeholderTextColor={C.faint} clearButtonMode="while-editing" returnKeyType="search" onFocus={() => (searching.current = true)} onBlur={() => (searching.current = false)} />
        </View>
      )}
      <Spot id="faces"><View style={s.faces}>
        {shown.map((p) => {
          const on = trip.pickupIds.includes(p.id)
          const off = p.id === trip.startId || p.id === trip.destId || (full && !on)
          return (
            <Pressable key={p.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: off }} disabled={off} onPress={() => toggle(p.id)} style={[s.face, { opacity: off ? 0.3 : 1 }]}>
              <View style={[s.faceRing, on && { borderColor: friendColor(p.id) }]}>
                <Avatar id={p.id} name={p.name} size={64} />
                {on && <View style={s.ok}><Icon name="check" size={14} color={C.bg} /></View>}
              </View>
              <Text style={s.faceName} numberOfLines={1}>{p.name}</Text>
            </Pressable>
          )
        })}
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/place', params: { id: 'new' } })} style={s.face}>
          <View style={[s.faceRing, { borderStyle: 'dashed', borderColor: C.line }]}>
            <View style={s.newFace}><Icon name="plus" size={28} color={C.soft} /></View>
          </View>
          <Text style={s.faceName}>{t('newFriend')}</Text>
        </Pressable>
      </View></Spot>
      {full && <Hint>{t('maxPickups', { n: MAX_PICKUPS })}</Hint>}
      {q !== '' && !shown.length && <Hint>{t('noMatches')}</Hint>}

      {n >= 2 && (
        <View style={{ gap: 10 }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: rulesOpen }} onPress={() => setRulesOpen(!rulesOpen)} style={s.rulesRow}>
            <Text style={s.rulesText}>{t('rulesCount', { n: trip.rules?.length ?? 0 })}</Text>
            <Icon name={rulesOpen ? 'up' : 'down'} size={22} color={C.muted} />
          </Pressable>
          {rulesOpen && (
            <>
              {trip.rules?.map((r, i) => (
                <View key={i} style={s.rule}>
                  <Text style={s.ruleText}>{ruleText(r)}</Text>
                  <IconBtn icon="x" label={t('removeRule', { rule: ruleText(r) })} size={20} onPress={() => set({ rules: trip.rules!.filter((_, j) => j !== i) })} />
                </View>
              ))}
              <View style={s.newRule}>
                <Text style={s.ruleHead}>{t('newRule')}</Text>
                <Pick kind="bare" value={draft.a} placeholder={t('ruleWho')} options={trip.pickupIds.map((id) => ({ value: id, label: byId(id).name, id }))} onChange={(a) => setDraft({ ...draft, a })} />
                <Pick kind="bare" value={draft.kind} placeholder={t('ruleKind')} options={(['first', 'notFirst', 'last', 'notLast', 'before', 'after'] as const).map((k) => ({ value: k, label: t(k) }))} onChange={(kind) => setDraft({ ...draft, kind })} />
                {pair && <Pick kind="bare" value={draft.b} placeholder={t('ruleOther')} options={trip.pickupIds.filter((id) => id !== draft.a).map((id) => ({ value: id, label: byId(id).name, id }))} onChange={(b) => setDraft({ ...draft, b })} />}
                <Btn icon="plus" label={t('addRule')} disabled={!trip.pickupIds.includes(draft.a) || (pair && (!trip.pickupIds.includes(draft.b) || draft.b === draft.a))} onPress={addRule} />
              </View>
            </>
          )}
        </View>
      )}
      {err !== '' && <Hint error>{err}</Hint>}
    </Screen>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { flex: 1, color: C.text, fontSize: 30, fontWeight: '700' },
  who: { minHeight: 64, borderRadius: 32, backgroundColor: C.surface, paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  whoLabel: { color: C.muted, fontSize: 16, fontWeight: '600', minWidth: 44 },
  minis: { flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  auto: { color: C.muted, fontSize: 14, marginStart: 6 },
  empty: { flex: 1, color: C.faint, fontSize: 17 },
  input: { minHeight: 50, borderRadius: 25, backgroundColor: C.surface, paddingHorizontal: 20, color: C.text, fontSize: 17 },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'flex-start' },
  face: { width: 82, alignItems: 'center', gap: 6 },
  faceRing: { padding: 4, borderRadius: 40, borderWidth: 3, borderColor: 'transparent' },
  newFace: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  ok: { position: 'absolute', end: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: C.ok, alignItems: 'center', justifyContent: 'center' },
  faceName: { color: C.soft, fontSize: 15, fontWeight: '600', maxWidth: 80 },
  rulesRow: { minHeight: 56, borderRadius: 28, paddingHorizontal: 20, backgroundColor: C.surface, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  rulesText: { color: C.text, fontSize: 17, fontWeight: '600' },
  rule: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: C.surface, borderRadius: 20, paddingStart: 20, paddingEnd: 6 },
  ruleText: { color: C.text, fontSize: 17, flex: 1, paddingVertical: 10 },
  newRule: { gap: 8, backgroundColor: C.surface, borderRadius: 24, padding: 12 },
  ruleHead: { color: C.muted, fontSize: 15, fontWeight: '600', paddingHorizontal: 8 },
})
