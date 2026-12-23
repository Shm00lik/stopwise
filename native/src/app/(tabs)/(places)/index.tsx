import { router, Stack } from 'expo-router'
import * as Haptics from 'expo-haptics'
import type { SearchBarCommands } from 'react-native-screens'
import { useRef, useState } from 'react'
import { ActionSheetIOS, Alert, Platform, StyleSheet, View } from 'react-native'
import { readShare } from '@shared/core/share'
import type { Place } from '@shared/core/types'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Avatar, Hint, IconBtn } from '@/ui/kit'
import { Group, Row } from '@/ui/List'
import { NativeButton } from '@/ui/NativeButton'
import { Screen } from '@/ui/Screen'

export default function Places() {
  const { t, lang, setLang, places, setPlaces, home, setTour } = useApp()
  const [q, setQ] = useState('')
  const searchBar = useRef<SearchBarCommands>(null)
  const edit = (id: string) => router.push({ pathname: '/place', params: { id } })
  const move = (i: number, d: -1 | 1) => {
    const next = [...places]
    ;[next[i], next[i + d]] = [next[i + d], next[i]]
    setPlaces(next)
  }
  const remove = (p: Place) =>
    Alert.alert(t('confirmDelete', { name: p.name }), undefined, [
      { text: t('cancel'), style: 'cancel' },
      { text: t('deleteName', { name: p.name }), style: 'destructive', onPress: () => setPlaces(places.filter((x) => x.id !== p.id)) },
    ])
  // Press and hold: the system action sheet (iPhone) or dialog (Android) with what you can do to a place.
  const actions = (p: Place, i: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const list = [
      { label: t('editPlace'), run: () => edit(p.id) },
      ...(i > 0 ? [{ label: t('moveUp', { name: p.name }), run: () => move(i, -1) }] : []),
      ...(i < places.length - 1 ? [{ label: t('moveDown', { name: p.name }), run: () => move(i, 1) }] : []),
      { label: t('deleteName', { name: p.name }), run: () => remove(p), destructive: true },
    ]
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        { title: p.name, options: [...list.map((a) => a.label), t('cancel')], cancelButtonIndex: list.length, destructiveButtonIndex: list.length - 1, userInterfaceStyle: 'dark' },
        (k) => list[k]?.run(),
      )
    } else {
      Alert.alert(p.name, undefined, [...list.map((a) => ({ text: a.label, style: a.destructive ? ('destructive' as const) : ('default' as const), onPress: a.run })), { text: t('cancel'), style: 'cancel' as const }])
    }
  }
  const shown = places.map((p, i) => ({ p, i })).filter(({ p }) => (p.name + ' ' + p.address).toLowerCase().includes(q.trim().toLowerCase()))
  const onSearch = (v: string) => {
    const shared = readShare(v) // a share link pasted into search: the old way in still works
    if (shared) {
      setQ('')
      searchBar.current?.clearText() // the pasted link must not stay in the box and hide the new place
      searchBar.current?.cancelSearch()
      return router.push({ pathname: '/add-shared', params: { link: v } })
    }
    setQ(v)
  }

  return (
    <Screen top={false}>
      <Stack.Screen
        options={{
          title: t('places'),
          headerRight: () => (
            <View style={s.actions}>
              <IconBtn icon="globe" label={t('language')} onPress={() => setLang(lang === 'he' ? 'en' : 'he')} size={22} />
              <IconBtn icon="help" label={t('tourHelp')} onPress={() => setTour(0)} size={22} />
              <IconBtn icon="qr" label={t('scan')} onPress={() => router.push('/scan')} size={22} />
            </View>
          ),
          headerSearchBarOptions: places.length
            ? { ref: searchBar, placeholder: t('search'), onChangeText: (e) => onSearch(e.nativeEvent.text), hideWhenScrolling: false, autoCapitalize: 'none', tintColor: '#fff', textColor: '#fff', headerIconColor: '#fff', hintTextColor: C.faint, barTintColor: C.surface, shouldShowHintSearchIcon: true }
            : undefined,
        }}
      />
      <Group header={t('myHome')}>
        {home ? (
          <>
            <Row
              title={home.name}
              subtitle={home.address}
              left={<View style={s.badge}><Icon name="home" size={22} color={C.text} /></View>}
              chevron
              label={`${t('myHome')}: ${home.name}`}
              onPress={() => edit('home')}
            />
            <Row title={t('share')} left={<View style={s.small}><Icon name="qr" size={20} color={C.soft} /></View>} chevron onPress={() => router.push('/share-home')} />
          </>
        ) : (
          <Row title={t('addHome')} subtitle={t('addHomeHint')} left={<View style={s.badge}><Icon name="home" size={22} color={C.text} /></View>} chevron onPress={() => edit('home')} />
        )}
      </Group>

      {places.length === 0 && (
        <>
          <Hint>{t('noPlaces')}</Hint>
          <NativeButton label={t('addPlace')} onPress={() => edit('new')} />
        </>
      )}
      {places.length > 0 && shown.length === 0 && <Hint>{t('noMatches')}</Hint>}
      {shown.length > 0 && (
        <Group footer={q ? undefined : t('placesHold')}>
          {shown.map(({ p, i }) => (
            <Row key={p.id} title={p.name} subtitle={p.address} left={<Avatar id={p.id} name={p.name} size={40} />} chevron onPress={() => edit(p.id)} onLongPress={() => actions(p, i)} />
          ))}
        </Group>
      )}
      {places.length > 0 && <NativeButton kind="tonal" label={t('addPlace')} onPress={() => edit('new')} />}
    </Screen>
  )
}

const s = StyleSheet.create({
  actions: { flexDirection: 'row' },
  badge: { width: 40, height: 40, borderRadius: 20, backgroundColor: C.raised, alignItems: 'center', justifyContent: 'center' },
  small: { width: 40, alignItems: 'center' },
})
