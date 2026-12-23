import { router } from 'expo-router'
import { useEffect, useRef, useState } from 'react'
import { BackHandler, StyleSheet, Text, View } from 'react-native'
import { useApp } from '@/lib/state'
import { C, R } from '@/lib/theme'
import { Btn } from './kit'
import { spots, type Measurable } from './Spot'

const STEPS = [
  { spot: 'start', text: 'tourA' },
  { spot: 'dest', text: 'tourB' },
  { spot: 'faces', text: 'tourC' },
  { spot: 'plan', text: 'tourD' },
] as const

type Box = { x: number; y: number; w: number; h: number }
const PAD = 6

/** The tour: a dim layer with a hole over the real control it is talking about, and one short line. */
export function Tour() {
  const { t, tour, setTour, places } = useApp()
  const root = useRef<Measurable>(null)
  const [box, setBox] = useState<Box | null>(null)
  const [height, setHeight] = useState(800) // of this layer, which is what the card's position is measured against

  // Always start on the Plan page, then measure the control once it has settled.
  useEffect(() => {
    if (tour === null) return
    setBox(null)
    if (tour === 0) router.navigate('/(tabs)/(plan)')
    const id = setTimeout(() => {
      const el = spots.get(STEPS[tour].spot)
      root.current?.measureInWindow((ox, oy) => el?.measureInWindow((x, y, w, h) => w && setBox({ x: x - ox, y: y - oy, w, h })))
    }, tour === 0 ? 500 : 80)
    return () => clearTimeout(id)
  }, [tour])
  useEffect(() => {
    if (tour === null) return
    const b = BackHandler.addEventListener('hardwareBackPress', () => (setTour(null), true))
    return () => b.remove()
  }, [tour, setTour])

  if (tour === null) return null
  const last = tour === STEPS.length - 1
  const close = (addPlace: boolean) => {
    setTour(null)
    if (addPlace) router.push({ pathname: '/place', params: { id: 'new' } })
  }
  const below = box ? box.y + box.h / 2 < height / 2 : false
  const hole = box && { left: box.x - PAD, top: box.y - PAD, width: box.w + PAD * 2, height: Math.min(box.h + PAD * 2, height - box.y + PAD) }
  return (
    <View ref={(v) => void (root.current = v)} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} style={StyleSheet.absoluteFill} pointerEvents="auto">
      {hole ? (
        <>
          <View style={[s.dim, { left: 0, right: 0, top: 0, height: hole.top }]} />
          <View style={[s.dim, { left: 0, right: 0, top: hole.top + hole.height, bottom: 0 }]} />
          <View style={[s.dim, { left: 0, width: hole.left, top: hole.top, height: hole.height }]} />
          <View style={[s.dim, { left: hole.left + hole.width, right: 0, top: hole.top, height: hole.height }]} />
          <View style={[s.ring, hole]} />
        </>
      ) : (
        <View style={[s.dim, StyleSheet.absoluteFill]} />
      )}
      <View style={[s.card, box ? (below ? { top: hole!.top + hole!.height + 14 } : { bottom: height - hole!.top + 14 }) : { top: height / 3 }]}>
        <Text style={s.text}>{t(STEPS[tour].text)}</Text>
        <View style={s.foot}>
          <Text style={s.step}>{t('tourStepOf', { n: tour + 1, total: STEPS.length })}</Text>
          {!last && <Btn kind="ghost" label={t('tourSkip')} onPress={() => close(false)} style={s.small} />}
          <Btn kind="primary" label={last ? (places.length ? t('tourDone') : t('tourFirstPlace')) : t('tourNext')} onPress={() => (last ? close(!places.length) : setTour(tour + 1))} style={s.small} />
        </View>
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  dim: { position: 'absolute', backgroundColor: '#000b' },
  ring: { position: 'absolute', borderRadius: 22, borderWidth: 3, borderColor: '#fff' },
  card: { position: 'absolute', start: 16, end: 16, backgroundColor: C.surface, borderRadius: R.group + 4, padding: 20, gap: 14 },
  text: { color: C.text, fontSize: 20, fontWeight: '700', lineHeight: 27 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  step: { flex: 1, color: C.muted, fontSize: 14 },
  small: { minHeight: 44, paddingHorizontal: 18 },
})
