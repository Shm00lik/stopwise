import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { leaveAt } from '@shared/core/times'
import { hhmm, useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Btn } from '@/ui/kit'
import { MapBox } from '@/ui/MapBox'
import { Screen } from '@/ui/Screen'
import { colorOf, StopList } from '@/ui/StopList'

/** The clock, re-read every 10 s, so the times on screen follow it. */
const useNow = () => {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10_000)
    return () => clearInterval(id)
  }, [])
  return now
}

export default function Result() {
  const { t, plan: planned, setPlan } = useApp()
  const now = useNow()
  const inset = useSafeAreaInsets()
  if (!planned) return null
  const plan = leaveAt(planned, now) // "leaving now" stays true while you look at the trip
  const totalS = plan.legsS.reduce((a, b) => a + b, 0)
  const last = plan.stops.length - 1
  return (
    <Screen
      top={false}
      footer={
        <Btn
          kind="primary"
          icon="route"
          label={t('startDriving')}
          onPress={() => {
            // You leave when you press Start: shift every ETA from plan time to now.
            setPlan({ ...leaveAt(planned, Date.now()), driving: true })
            router.replace('/drive')
          }}
        />
      }
    >
      <View style={{ height: inset.top + 28 }} />
      <View style={s.head}>
        <Text style={s.at}>{t('arriveAt', { name: plan.stops[last].name })}</Text>
        <Text style={s.clock}>{hhmm(plan.times[plan.times.length - 1])}</Text>
        <View style={s.stats}>
          <Text style={s.stat}>{t('minutes', { min: Math.round(totalS / 60) })}</Text>
          <Text style={s.stat}>{t('km', { km: (plan.distM / 1000).toFixed(1) })}</Text>
          <Text style={s.stat}>{t('leavingNow')}</Text>
        </View>
      </View>
      <StopList plan={plan} />
      <MapBox
        points={plan.stops.map((st, i) => ({ ...st, color: i === last ? C.ok : i > 0 ? colorOf(st) : undefined }))}
        line={plan.geometry}
      />
    </Screen>
  )
}

const s = StyleSheet.create({
  head: { alignItems: 'center', gap: 4 },
  at: { color: C.soft, fontSize: 18 },
  clock: { color: C.text, fontSize: 52, fontWeight: '800', fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', gap: 10, marginTop: 4 },
  stat: { color: C.soft, fontSize: 15, fontWeight: '600', backgroundColor: C.surface, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, overflow: 'hidden' },
})
