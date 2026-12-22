import { router } from 'expo-router'
import { Modal, StyleSheet, Text, View } from 'react-native'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon, type IconName } from './Icon'
import { Btn } from './kit'

const STEPS: { icon: IconName; title: 'tour1Title' | 'tour2Title' | 'tour3Title'; body: 'tour1Body' | 'tour2Body' | 'tour3Body' }[] = [
  { icon: 'people', title: 'tour1Title', body: 'tour1Body' },
  { icon: 'plus', title: 'tour2Title', body: 'tour2Body' },
  { icon: 'route', title: 'tour3Title', body: 'tour3Body' },
]

/** First-run tour: three cards over the real app. */
export function Tour() {
  const { t, tour, setTour, places, dir } = useApp()
  if (tour === null) return null
  const step = STEPS[tour]
  const last = tour === STEPS.length - 1
  const close = (addPlace: boolean) => {
    setTour(null)
    if (addPlace) router.push({ pathname: '/place', params: { id: 'new' } })
  }
  return (
    <Modal transparent animationType="fade" onRequestClose={() => close(false)}>
      <View style={[s.shade, dir]}>
        <View style={s.card}>
          <View style={s.badge}><Icon name={step.icon} size={40} color={C.bg} /></View>
          <Text style={s.title}>{t(step.title)}</Text>
          <Text style={s.body}>{t(step.body)}</Text>
          <View style={s.dots} accessibilityLabel={t('tourStepOf', { n: tour + 1, total: STEPS.length })}>
            {STEPS.map((_, i) => <View key={i} style={[s.dot, i === tour && { backgroundColor: C.text, width: 22 }]} />)}
          </View>
          <Btn kind="primary" label={last ? (places.length ? t('tourDone') : t('tourFirstPlace')) : t('tourNext')} onPress={() => (last ? close(!places.length) : setTour(tour + 1))} />
          {!last && <Btn kind="ghost" label={t('tourSkip')} onPress={() => close(false)} style={{ borderWidth: 0 }} />}
        </View>
      </View>
    </Modal>
  )
}

const s = StyleSheet.create({
  shade: { flex: 1, backgroundColor: '#000b', justifyContent: 'flex-end', padding: 16 },
  card: { backgroundColor: C.surface, borderRadius: 36, padding: 26, gap: 14, alignItems: 'stretch' },
  badge: { alignSelf: 'center', width: 80, height: 80, borderRadius: 40, backgroundColor: '#ffd36e', alignItems: 'center', justifyContent: 'center' },
  title: { color: C.text, fontSize: 26, fontWeight: '800', textAlign: 'center' },
  body: { color: C.soft, fontSize: 18, lineHeight: 25, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 8, justifyContent: 'center', marginVertical: 6 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.line },
})
