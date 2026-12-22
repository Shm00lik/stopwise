import { StyleSheet, Text, View } from 'react-native'
import { friendColor, initial } from '@shared/core/friends'
import type { Plan, Stop } from '@shared/core/types'
import { hhmm, useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from './Icon'
import { Avatar } from './kit'

export const colorOf = (s: Stop) => friendColor(s.id ?? s.name)

/** Round avatar for a stop: you, a friend's coloured initial, or the destination pin. */
export function Mini({ plan, i, size = 40, state, room }: { plan: Plan; i: number; size?: number; state?: 'done' | 'cur'; room?: boolean }) {
  const s = plan.stops[i]
  const end = i === plan.stops.length - 1
  const box = room ? size + 6 : size // room: leave space for the current-stop ring so the row doesn't jump
  return (
    <View style={{ width: box, height: box, opacity: state === 'done' ? 0.4 : 1, alignItems: 'center', justifyContent: 'center' }}>
      {state === 'cur' && <View style={{ position: 'absolute', width: box, height: box, borderRadius: box / 2, borderWidth: 2, borderColor: "#fff" }} />}
      {i === 0 || end ? (
        <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={i === 0 ? 'me' : 'pin'} size={size * 0.55} color={C.text} />
        </View>
      ) : (
        <Avatar id={s.id ?? s.name} name={s.name} size={size}>{state === 'done' ? <Icon name="check" size={size * 0.5} color={C.bg} /> : undefined}</Avatar>
      )}
    </View>
  )
}

/** The saved "here" name is in the language of when it was planned, so name it in today's. */
export const stopName = (plan: Plan, i: number, t: (k: 'hereName') => string) => (i === 0 && plan.fromHere ? t('hereName') : plan.stops[i].name)

export function StopList({ plan }: { plan: Plan }) {
  const { t } = useApp()
  return (
    <View style={s.list}>
      {plan.stops.map((_, i) => (
        <View key={i} style={s.row}>
          <Mini plan={plan} i={i} />
          <Text style={s.name} numberOfLines={1}>{stopName(plan, i, t)}</Text>
          {i > 0 && <Text style={s.gap}>{'\u200E+' + Math.round(plan.legsS[i - 1] / 60)}</Text>}
          <Text style={s.time}>{i === 0 ? t('now') : hhmm(plan.times[i - 1])}</Text>
        </View>
      ))}
    </View>
  )
}

export { initial }

const s = StyleSheet.create({
  list: { backgroundColor: C.surface, borderRadius: 28, padding: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingHorizontal: 10 },
  name: { flex: 1, color: C.text, fontSize: 19, fontWeight: '600' },
  gap: { color: C.muted, fontSize: 15, writingDirection: 'ltr' },
  time: { color: C.text, fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'], minWidth: 54, textAlign: 'right' },
})
