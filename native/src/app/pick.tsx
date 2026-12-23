import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { FlatList, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { getPickRequest } from '@/lib/picker'
import { useApp } from '@/lib/state'
import { C, R, T } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar } from '@/ui/kit'
import { Row } from '@/ui/List'

/** The choice sheet: a system sheet with a plain list and a check on the current choice. */
export default function PickSheet() {
  const req = getPickRequest()
  const { dir } = useApp()
  const inset = useSafeAreaInsets()
  if (!req) return null
  return (
    <View style={[s.root, dir]}>
      <Text style={s.title}>{req.title}</Text>
      <FlatList
        data={req.options}
        keyExtractor={(o) => o.value}
        contentContainerStyle={{ paddingBottom: inset.bottom + 16 }}
        ItemSeparatorComponent={() => <View style={s.sep} />}
        renderItem={({ item }) => (
          <Row
            title={item.label}
            disabled={item.disabled}
            left={item.id ? <Avatar id={item.id} name={item.label} size={34} /> : <View style={{ width: 34 }} />}
            right={item.value === req.value ? <Icon name="check" size={22} color={C.ok} /> : undefined}
            onPress={() => {
              Haptics.selectionAsync()
              req.onChange(item.value)
              router.back()
            }}
          />
        )}
      />
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  title: { color: C.text, ...T.headline, textAlign: 'center', paddingTop: 18, paddingBottom: 10, minHeight: R.hit },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.separator, marginStart: 62 },
})
