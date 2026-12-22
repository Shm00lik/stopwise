import { useState } from 'react'
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from './Icon'
import { Avatar } from './kit'

export type Option = { value: string; label: string; id?: string; disabled?: boolean }

/** A row that opens the system's page sheet with a list to choose from: the native replacement for a <select>. */
export function Pick({ kind, label, value, options, onChange, placeholder }: { kind: 'start' | 'dest' | 'bare'; label?: string; value: string; options: Option[]; onChange: (v: string) => void; placeholder: string }) {
  const { t, dir } = useApp()
  const [open, setOpen] = useState(false)
  const inset = useSafeAreaInsets()
  const cur = options.find((o) => o.value === value)
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label ?? ''} ${cur?.label ?? placeholder}`} onPress={() => setOpen(true)} style={({ pressed }) => [s.pill, pressed && { opacity: 0.7 }]}>
        {kind !== 'bare' && <View style={[s.dot, kind === 'start' ? { borderColor: C.soft, borderWidth: 3 } : { backgroundColor: C.ok }]} />}
        {label && <Text style={s.small}>{label}</Text>}
        <Text style={[s.value, !cur && { color: C.faint }]} numberOfLines={1}>{cur?.label ?? placeholder}</Text>
        <Icon name="down" size={20} color={C.muted} />
      </Pressable>
      <Modal visible={open} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setOpen(false)}>
        <View style={[s.sheet, dir]}>
          <View style={s.sheetTop}>
            <Text style={s.sheetTitle}>{label ?? placeholder}</Text>
            <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setOpen(false)}>
              <Text style={s.close}>{t('close')}</Text>
            </Pressable>
          </View>
          <FlatList
            data={options}
            keyExtractor={(o) => o.value}
            contentContainerStyle={{ paddingBottom: inset.bottom + 20 }}
            renderItem={({ item }) => (
              <Pressable
                disabled={item.disabled}
                onPress={() => (onChange(item.value), setOpen(false))}
                style={({ pressed }) => [s.opt, { opacity: item.disabled ? 0.35 : pressed ? 0.6 : 1 }]}
              >
                {item.id ? <Avatar id={item.id} name={item.label} size={36} /> : <View style={{ width: 36 }} />}
                <Text style={s.optText}>{item.label}</Text>
                {item.value === value && <Icon name="check" size={22} color={C.ok} />}
              </Pressable>
            )}
          />
        </View>
      </Modal>
    </>
  )
}

const s = StyleSheet.create({
  pill: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderRadius: 30, paddingHorizontal: 20, backgroundColor: C.surface },
  dot: { width: 14, height: 14, borderRadius: 7 },
  small: { color: C.muted, fontSize: 16, fontWeight: '600', minWidth: 44 },
  value: { flex: 1, color: C.text, fontSize: 19, fontWeight: '600' },
  sheet: { flex: 1, backgroundColor: C.bg },
  sheetTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20 },
  sheetTitle: { color: C.text, fontSize: 22, fontWeight: '700' },
  close: { color: C.soft, fontSize: 17, fontWeight: '600' },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingHorizontal: 20 },
  optText: { flex: 1, color: C.text, fontSize: 19 },
})
