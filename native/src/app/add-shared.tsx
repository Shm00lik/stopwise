import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readShare } from '@shared/core/share'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Avatar } from '@/ui/kit'
import { Group } from '@/ui/List'
import { NativeButton } from '@/ui/NativeButton'
import { MapBox } from '@/ui/MapBox'
import { Screen } from '@/ui/Screen'

/** Someone's home arrived in a link (their QR code): show who and where, then add it to Places. */
export default function AddShared() {
  const { link } = useLocalSearchParams<{ link: string }>()
  const { t, places, setPlaces } = useApp()
  const place = link ? readShare(link) : null
  const [name, setName] = useState(place?.name ?? '')
  const inset = useSafeAreaInsets()
  if (!place) return null
  const exists = places.some((p) => p.id === place.id)
  return (
    <Screen top={false}>
      <View style={{ height: inset.top - 8 }} />
      <View style={s.gift}>
        <Avatar id={place.id} name={name || place.name} size={96} />
        <Text style={s.h1}>{t('addShared', { name: place.name })}</Text>
        {place.address !== '' && <Text style={s.addr}>{place.address}</Text>}
      </View>
      <MapBox points={[place]} />
      <Group>
        <View style={s.field}>
          <Text style={s.label}>{t('name')}</Text>
          <TextInput style={s.input} value={name} onChangeText={setName} />
        </View>
      </Group>
      <NativeButton
        label={exists ? t('updateAddress') : t('addToPlaces')}
        disabled={!name.trim()}
        onPress={() => {
          const p = { ...place, name: name.trim() }
          setPlaces(exists ? places.map((x) => (x.id === p.id ? p : x)) : [...places, p])
          router.dismissTo('/(tabs)/(places)')
        }}
      />
      <NativeButton kind="text" label={t('notNow')} onPress={() => router.back()} />
    </Screen>
  )
}

const s = StyleSheet.create({
  gift: { alignItems: 'center', gap: 8 },
  h1: { color: C.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  addr: { color: C.soft, fontSize: 17, textAlign: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: 52, paddingHorizontal: 16, gap: 12 },
  label: { color: C.muted, fontSize: 16, width: 78 },
  input: { flex: 1, minHeight: 52, color: C.text, fontSize: 17, paddingVertical: 0 },
})
