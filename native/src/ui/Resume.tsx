import { router } from 'expo-router'
import { StyleSheet, Text, View } from 'react-native'
import type { Plan } from '@shared/core/types'
import { useApp } from '@/lib/state'
import { C, R } from '@/lib/theme'
import { Btn } from './kit'

/** "Trip in progress": back into the result or drive screen. */
export function Resume({ plan }: { plan: Plan }) {
  const { t } = useApp()
  const next = plan.stops[Math.min(Math.max(plan.step, 1), plan.stops.length - 1)]
  return (
    <View style={s.banner}>
      <View style={{ flex: 1 }}>
        <Text style={s.title}>{t(plan.driving ? 'tripOn' : 'tripReady')}</Text>
        <Text style={s.sub}>{plan.driving ? t('tripNext', { name: next.name }) : plan.stops[plan.stops.length - 1].name}</Text>
      </View>
      <Btn kind="primary" label={t('resume')} onPress={() => router.push(plan.driving ? '/drive' : '/result')} style={{ minHeight: 48 }} />
    </View>
  )
}

const s = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: C.raised, borderRadius: R.group, padding: 14, paddingStart: 22 },
  title: { color: C.text, fontSize: 18, fontWeight: '700' },
  sub: { color: C.soft, fontSize: 15 },
})
