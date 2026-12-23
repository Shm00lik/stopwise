import { router } from 'expo-router'
import { StyleSheet, View } from 'react-native'
import { C } from '@/lib/theme'
import { setPickRequest, type Option } from '@/lib/picker'
import { Row } from './List'

export type { Option }

/**
 * A list row that opens the system sheet with the choices (see app/pick.tsx): the native replacement for a <select>.
 * It is a Row, so it goes inside a Group.
 */
export function Pick({ kind, label, value, options, onChange, placeholder }: { kind: 'start' | 'dest' | 'bare'; label?: string; value: string; options: Option[]; onChange: (v: string) => void; placeholder: string }) {
  const cur = options.find((o) => o.value === value)
  return (
    <Row
      title={label ?? cur?.label ?? placeholder}
      value={label ? (cur?.label ?? placeholder) : undefined}
      left={kind === 'bare' ? undefined : <View style={[s.dot, kind === 'start' ? { borderColor: C.soft, borderWidth: 3 } : { backgroundColor: C.ok }]} />}
      chevron
      onPress={() => {
        setPickRequest({ title: label ?? placeholder, options, value, onChange })
        router.push('/pick')
      }}
    />
  )
}


const s = StyleSheet.create({
  dot: { width: 14, height: 14, borderRadius: 7 },
})
