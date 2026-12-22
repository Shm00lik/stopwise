import { router, useLocalSearchParams } from 'expo-router'
import { useState } from 'react'
import { StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { readShare } from '@shared/core/share'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Avatar, Btn } from '@/ui/kit'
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
      <View style={{ gap: 6 }}>
        <Text style={s.label}>{t('name')}</Text>
        <TextInput style={s.input} value={name} onChangeText={setName} />
      </View>
      <Btn
        kind="primary"
        icon={exists ? 'check' : 'plus'}
        label={exists ? t('updateAddress') : t('addToPlaces')}
        disabled={!name.trim()}
        onPress={() => {
          const p = { ...place, name: name.trim() }
          setPlaces(exists ? places.map((x) => (x.id === p.id ? p : x)) : [...places, p])
          router.dismissTo('/places')
        }}
      />
      <Btn kind="ghost" label={t('notNow')} onPress={() => router.back()} />
    </Screen>
  )
}

const s = StyleSheet.create({
  gift: { alignItems: 'center', gap: 8 },
  h1: { color: C.text, fontSize: 28, fontWeight: '700', textAlign: 'center' },
  addr: { color: C.soft, fontSize: 17, textAlign: 'center' },
  label: { color: C.muted, fontSize: 15, fontWeight: '600', paddingHorizontal: 8 },
  input: { minHeight: 56, borderRadius: 28, backgroundColor: C.surface, paddingHorizontal: 20, color: C.text, fontSize: 18 },
})
