import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { readShare } from '@shared/core/share'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar, Btn, Hint, IconBtn } from '@/ui/kit'
import { Screen } from '@/ui/Screen'

export default function Places() {
  const { t, lang, setLang, places, setPlaces, home, setTour } = useApp()
  const [q, setQ] = useState('')
  const edit = (id: string) => router.push({ pathname: '/place', params: { id } })
  const move = (i: number, d: -1 | 1) => {
    const next = [...places]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setPlaces(next)
  }
  const shown = places.map((p, i) => ({ p, i })).filter(({ p }) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase()))

  return (
    <Screen>
      <View style={s.top}>
        <Text style={s.h1}>{t('places')}</Text>
        <View style={s.actions}>
          <IconBtn icon="globe" label={t('language')} onPress={() => setLang(lang === 'he' ? 'en' : 'he')} size={24} />
          <IconBtn icon="help" label={t('tourHelp')} onPress={() => setTour(0)} size={24} />
          <IconBtn icon="qr" label={t('scan')} onPress={() => router.push('/scan')} size={24} />
        </View>
      </View>

      {home ? (
        <View style={s.home}>
          <Pressable accessibilityRole="button" accessibilityLabel={`${t('myHome')}: ${home.name}`} onPress={() => edit('home')} style={s.homeMain}>
            <View style={s.badge}><Icon name="home" size={26} color={C.text} /></View>
            <View style={{ flex: 1 }}>
              <Text style={s.small}>{t('myHome')}</Text>
              <Text style={s.name}>{home.name}</Text>
              <Text style={s.addr} numberOfLines={1}>{home.address}</Text>
            </View>
          </Pressable>
          <Btn icon="qr" label={t('share')} onPress={() => router.push('/share-home')} style={{ minHeight: 48 }} />
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => edit('home')} style={s.homeEmpty}>
          <View style={s.badge}><Icon name="home" size={26} color={C.text} /></View>
          <View style={{ flex: 1 }}>
            <Text style={s.name}>{t('addHome')}</Text>
            <Text style={s.addr}>{t('addHomeHint')}</Text>
          </View>
        </Pressable>
      )}

      {places.length > 0 && (
        <TextInput
          style={s.input}
          value={q}
          onChangeText={(v) => {
            const shared = readShare(v) // a share link pasted into search: the old way in still works
            if (shared) return router.push({ pathname: '/add-shared', params: { link: v } })
            setQ(v)
          }}
          placeholder={t('search')}
          placeholderTextColor={C.faint}
          clearButtonMode="while-editing"
        />
      )}
      {places.length === 0 && (
        <>
          <Hint>{t('noPlaces')}</Hint>
          <Btn kind="primary" icon="plus" label={t('addPlace')} onPress={() => edit('new')} />
        </>
      )}
      {places.length > 0 && shown.length === 0 && <Hint>{t('noMatches')}</Hint>}
      {shown.length > 0 && (
        <View style={s.group}>
          {shown.map(({ p, i }) => (
            <View key={p.id} style={s.row}>
              <Pressable accessibilityRole="button" onPress={() => edit(p.id)} style={s.rowMain}>
                <Avatar id={p.id} name={p.name} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{p.name}</Text>
                  <Text style={s.addr} numberOfLines={1}>{p.address}</Text>
                </View>
              </Pressable>
              {!q && (
                <View style={s.reorder}>
                  <IconBtn icon="up" size={20} label={t('moveUp', { name: p.name })} disabled={i === 0} onPress={() => move(i, -1)} />
                  <IconBtn icon="down" size={20} label={t('moveDown', { name: p.name })} disabled={i === places.length - 1} onPress={() => move(i, 1)} />
                </View>
              )}
            </View>
          ))}
        </View>
      )}
      {places.length > 0 && <Btn icon="plus" label={t('addPlace')} onPress={() => edit('new')} />}
    </Screen>
  )
}

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  h1: { color: C.text, fontSize: 32, fontWeight: '700' },
  actions: { flexDirection: 'row' },
  home: { backgroundColor: C.surface, borderRadius: 28, padding: 12, gap: 10 },
  homeMain: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 4 },
  homeEmpty: { flexDirection: 'row', alignItems: 'center', gap: 14, backgroundColor: C.surface, borderRadius: 28, padding: 16, borderWidth: 2, borderStyle: 'dashed', borderColor: C.line },
  badge: { width: 52, height: 52, borderRadius: 26, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' },
  small: { color: C.muted, fontSize: 14 },
  name: { color: C.text, fontSize: 18, fontWeight: '700' },
  addr: { color: C.muted, fontSize: 15 },
  input: { minHeight: 50, borderRadius: 25, backgroundColor: C.surface, paddingHorizontal: 20, color: C.text, fontSize: 17 },
  group: { backgroundColor: C.surface, borderRadius: 28, overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 68, paddingStart: 14 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 10 },
  reorder: { flexDirection: 'row' },
})
