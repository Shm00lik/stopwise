import { router, Stack } from 'expo-router'
import * as Haptics from 'expo-haptics'
import { useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, View, type ScrollViewInstance } from 'react-native'
import { friendColor } from '@shared/core/friends'
import { NetError } from '@shared/core/net'
import { MAX_PICKUPS, obeys, type Rule } from '@shared/core/optimize'
import { NoRouteError, planTrip, RulesError } from '@shared/core/plan'
import { keepRules, type Place, type Stop, type Trip } from '@shared/core/types'
import { here } from '@/lib/here'
import { useApp } from '@/lib/state'
import { C, T } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar, Hint, IconBtn } from '@/ui/kit'
import { Group, Row } from '@/ui/List'
import { Pick } from '@/ui/Pick'
import { Spot } from '@/ui/Spot'
import { NativeButton } from '@/ui/NativeButton'
import { Screen } from '@/ui/Screen'
import { Resume } from '@/ui/Resume'

const matches = (p: Place, q: string) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase())

export default function PlanForm() {
  const { t, places, home, plan, trip: saved, saveTrip, setPlan } = useApp()
  // Your home can be the start or the destination, never a pickup; its name is yours, so it shows as "My home".
  const ends = home && !places.some((p) => p.id === home.id) ? [{ ...home, name: t('myHome') }, ...places] : places
  const [trip, setTrip] = useState<Trip>(() => saved ?? { startId: 'here', pickupIds: [], destId: '' })
  const [q, setQ] = useState('')
  const scroll = useRef<ScrollViewInstance>(null)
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
    Haptics.selectionAsync()
    set({ pickupIds: trip.pickupIds.includes(id) ? trip.pickupIds.filter((x) => x !== id) : [...trip.pickupIds, id] })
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
      top={false}
      footer={
        <Spot id="plan"><NativeButton
          disabled={!trip.destId || !!busy}
          label={busy || (err ? t('retry') : !trip.destId ? t('pickDest') : n === 0 ? t('planBtn') : n === 1 ? t('planBtn1') : t('planBtnN', { n }))}
          onPress={go}
        /></Spot>
      }
    >
      {plan && <Resume plan={plan} />}
      <Stack.Screen
        options={{
          title: plan ? t('newTrip') : t('planTitle'),
          headerSearchBarOptions: places.length
            ? { placeholder: t('search'), onChangeText: (e) => setQ(e.nativeEvent.text), hideWhenScrolling: false, autoCapitalize: 'none', tintColor: '#fff', textColor: '#fff', headerIconColor: '#fff', hintTextColor: C.faint, barTintColor: C.surface, shouldShowHintSearchIcon: true }
            : undefined,
        }}
      />
      <Group>
        <Spot id="start"><Pick kind="start" label={t('start')} value={trip.startId} placeholder={t('here')} options={[{ value: 'here', label: t('here') }, ...opts(trip.destId)]} onChange={(v) => set({ startId: v, pickupIds: trip.pickupIds.filter((id) => id !== v) })} /></Spot>
        <Row
          title={t('pickups')}
          right={
            n ? (
              <View style={s.minis}>
                {trip.pickupIds.map((id) => (
                  <Pressable key={id} accessibilityRole="button" accessibilityLabel={t('removePickup', { name: byId(id).name })} hitSlop={4} onPress={() => toggle(id)}>
                    <Avatar id={id} name={byId(id).name} size={34} />
                  </Pressable>
                ))}
              </View>
            ) : (
              <Text style={s.empty} numberOfLines={1}>{t('pickHint')}</Text>
            )
          }
          value={n > 1 ? t('autoOrder') : undefined}
        />
        <Spot id="dest"><Pick kind="dest" label={t('destination')} value={trip.destId} placeholder={t('choose')} options={opts()} onChange={setDest} /></Spot>
      </Group>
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
        <Group>
          <Row title={t('rulesCount', { n: trip.rules?.length ?? 0 })} onPress={() => setRulesOpen(!rulesOpen)} right={<View style={{ transform: [{ rotate: rulesOpen ? '180deg' : '0deg' }] }}><Icon name="down" size={18} color={C.faint} /></View>} />
          {rulesOpen ? trip.rules?.map((r, i) => (
            <Row key={i} title={ruleText(r)} right={<IconBtn icon="x" label={t('removeRule', { rule: ruleText(r) })} size={20} onPress={() => set({ rules: trip.rules!.filter((_, j) => j !== i) })} />} />
          )) : null}
          {rulesOpen ? <Pick kind="bare" value={draft.a} placeholder={t('ruleWho')} options={trip.pickupIds.map((id) => ({ value: id, label: byId(id).name, id }))} onChange={(a) => setDraft({ ...draft, a })} /> : null}
          {rulesOpen ? <Pick kind="bare" value={draft.kind} placeholder={t('ruleKind')} options={(['first', 'notFirst', 'last', 'notLast', 'before', 'after'] as const).map((k) => ({ value: k, label: t(k) }))} onChange={(kind) => setDraft({ ...draft, kind })} /> : null}
          {rulesOpen && pair ? <Pick kind="bare" value={draft.b} placeholder={t('ruleOther')} options={trip.pickupIds.filter((id) => id !== draft.a).map((id) => ({ value: id, label: byId(id).name, id }))} onChange={(b) => setDraft({ ...draft, b })} /> : null}
          {rulesOpen ? <Row title={t('addRule')} left={<Icon name="plus" size={20} color={C.soft} />} disabled={!trip.pickupIds.includes(draft.a) || (pair && (!trip.pickupIds.includes(draft.b) || draft.b === draft.a))} onPress={addRule} /> : null}
        </Group>
      )}
      {err !== '' && <Hint error>{err}</Hint>}
    </Screen>
  )
}

const s = StyleSheet.create({
  minis: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1, flexWrap: 'wrap', justifyContent: 'flex-end' },
  empty: { color: C.faint, ...T.body, flexShrink: 1 },
  faces: { flexDirection: 'row', flexWrap: 'wrap', gap: 14, justifyContent: 'flex-start' },
  face: { width: 82, alignItems: 'center', gap: 6 },
  faceRing: { padding: 4, borderRadius: 40, borderWidth: 3, borderColor: 'transparent' },
  newFace: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  ok: { position: 'absolute', end: -2, bottom: -2, width: 24, height: 24, borderRadius: 12, backgroundColor: C.ok, alignItems: 'center', justifyContent: 'center' },
  faceName: { color: C.soft, ...T.footnote, fontWeight: '600', maxWidth: 80 },
})
