import { presentContactPickerAsync } from 'expo-contacts/legacy'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert, KeyboardAvoidingView, PermissionsAndroid, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { missingNumber, searchAddress, type Hit } from '@shared/core/photon'
import { PHONE } from '@shared/core/share'
import type { Place } from '@shared/core/types'
import { here } from '@/lib/here'
import { useApp } from '@/lib/state'
import { C, R, T } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Hint } from '@/ui/kit'
import { Group, Row } from '@/ui/List'
import { MapBox } from '@/ui/MapBox'


/** Add or edit a place (or your home): the system's modal sheet. */
export default function PlaceEditor() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t, lang, dir, places, setPlaces, home, setHome } = useApp()
  const isHome = id === 'home'
  const place = isHome ? home : id === 'new' ? null : (places.find((p) => p.id === id) ?? null)
  const inset = useSafeAreaInsets()
  const [name, setName] = useState(place?.name ?? '')
  const [address, setAddress] = useState(place?.address ?? '')
  const [phone, setPhone] = useState(place?.phone ?? '')
  const [pos, setPos] = useState(place ? { lat: place.lat, lon: place.lon } : null)
  const [fitKey, setFitKey] = useState('initial')
  const [hits, setHits] = useState<Hit[] | null>(null)
  const [msg, setMsg] = useState('')
  const [typed, setTyped] = useState(false)
  const [noNumber, setNoNumber] = useState('')
  const [locating, setLocating] = useState(false)
  const [note, setNote] = useState('') // what happened with the contact picker
  const [numbers, setNumbers] = useState<string[]>([]) // a picked contact with several numbers: choose one
  const badPhone = phone.trim() !== '' && !PHONE.test(phone.trim())
  const near = places[0]

  useEffect(() => {
    if (!typed || address.trim().length < 3) return setHits(null)
    let live = true
    const timer = setTimeout(() => {
      searchAddress(address, lang, near)
        .then((h) => {
          if (!live) return
          setHits(h)
          setMsg(h.length ? '' : t('noResults'))
        })
        .catch(() => live && setMsg(t('searchFailed')))
    }, 400) // Photon fair use: wait for typing to pause
    return () => {
      live = false
      clearTimeout(timer)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address, typed])

  // The system contact picker: fills the name and the phone. iOS needs no permission; Android reads the picked contact afterwards and crashes the app without READ_CONTACTS.
  const pickContact = async () => {
    setNumbers([])
    setNote('')
    try {
      if (Platform.OS === 'android' && (await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.READ_CONTACTS)) !== 'granted') return setNote(t('contactsDenied'))
      const c = await presentContactPickerAsync()
      if (!c) return
      const full = c.name || [c.firstName, c.lastName].filter(Boolean).join(' ')
      if (full) setName(full)
      setPhone('') // never keep the previous contact's number
      const nums = [...new Set((c.phoneNumbers ?? []).map((p) => (p.number ?? '').replace(/[^\d +()-]/g, '').trim()).filter((n) => PHONE.test(n)))]
      if (nums.length === 1) setPhone(nums[0])
      else if (nums.length > 1) setNumbers(nums)
      else setNote(t('noContactPhone'))
    } catch {
      setNote(t('contactsFailed'))
    }
  }
  const moveTo = (p: { lat: number; lon: number }, key: string) => (setPos(p), setFitKey(key))
  const pick = (h: Hit) => {
    const n = missingNumber(address, h)
    setAddress(n ? address.trim() : h.label)
    setNoNumber(n ?? '')
    moveTo({ lat: h.lat, lon: h.lon }, h.label + h.lat + h.lon)
    setHits(null)
    setTyped(false)
  }
  const useHere = async () => {
    setLocating(true)
    try {
      const c = await here()
      moveTo({ lat: c.latitude, lon: c.longitude }, 'here' + c.latitude)
      setNoNumber('')
    } catch {
      setMsg(t('locDenied'))
    } finally {
      setLocating(false)
    }
  }
  const save = () => {
    if (!pos) return
    const p: Place = { id: place?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`, name: name.trim(), address: address.trim(), ...pos, ...(phone.trim() ? { phone: phone.trim() } : {}) }
    if (isHome) setHome(p)
    else setPlaces(place ? places.map((x) => (x.id === p.id ? p : x)) : [...places, p])
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    router.back()
  }
  const remove = () =>
    Alert.alert(t('confirmDelete', { name: place!.name }), undefined, [
      { text: t('cancel'), style: 'cancel' },
      {
        text: t('deleteName', { name: place!.name }),
        style: 'destructive',
        onPress: () => {
          if (isHome) setHome(null)
          else setPlaces(places.filter((x) => x.id !== place!.id))
          router.back()
        },
      },
    ])

  const canSave = !!name.trim() && !!pos && !badPhone
  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[s.top, { paddingTop: Platform.OS === 'android' ? inset.top + 8 : 14 }]}>
        <Pressable accessibilityRole="button" hitSlop={10} style={s.topBtn} onPress={() => router.back()}>
          <Text style={s.cancel}>{t('cancel')}</Text>
        </Pressable>
        <Text style={s.title}>{isHome ? t('myHome') : place ? t('editPlace') : t('addPlace')}</Text>
        <Pressable accessibilityRole="button" hitSlop={10} style={s.topBtn} disabled={!canSave} onPress={save}>
          <Text style={[s.cancel, s.save, !canSave && { opacity: 0.35 }]}>{t('save')}</Text>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: inset.bottom + 40 }}>
        <Group footer={note || undefined}>
          <Row title={t('pickContact')} left={<Icon name="people" size={22} color={C.soft} />} chevron onPress={pickContact} />
        </Group>
        {numbers.length > 0 && (
          <Group header={t('pickNumber')}>
            {numbers.map((n) => (
              <Row key={n} title={n} left={<Icon name="phone" size={20} color={C.soft} />} onPress={() => (setPhone(n), setNumbers([]))} />
            ))}
          </Group>
        )}
        <Group footer={badPhone ? t('badPhone') : t(isHome ? 'homePhoneHint' : 'phoneHint')}>
          <Field label={t('name')}>
            <TextInput style={s.input} value={name} onChangeText={setName} placeholder={isHome ? t('homeNamePh') : t('namePh')} placeholderTextColor={C.faint} autoFocus={!place} />
          </Field>
          <Field label={t('phone')}>
            <TextInput style={[s.input, { writingDirection: 'ltr', textAlign: dir.direction === 'rtl' ? 'right' : 'left' }]} value={phone} onChangeText={setPhone} keyboardType="phone-pad" textContentType={isHome ? 'telephoneNumber' : 'none'} />
          </Field>
        </Group>
        <Group footer={msg || undefined}>
          <Field label={t('address')}>
            <TextInput
              style={s.input}
              value={address}
              placeholder={t('addressPh')}
              placeholderTextColor={C.faint}
              returnKeyType="search"
              onChangeText={(v) => {
                setAddress(v)
                setTyped(true)
                setMsg('')
              }}
            />
          </Field>
          {hits && hits.length > 0 ? hits.map((h, i) => (
            <Row key={i} title={h.label} value={missingNumber(address, h) ? t('street') : undefined} left={<Icon name="pin" size={20} color={C.muted} />} onPress={() => pick(h)} />
          )) : null}
          <Row title={locating ? t('locating') : t('useHere')} left={<Icon name="locate" size={20} color={C.soft} />} disabled={locating} onPress={useHere} />
        </Group>
        {noNumber !== '' && (
          <View style={s.note}>
            <Icon name="pin" size={20} color={C.soft} />
            <Text style={s.noteText}>{t('noNumber', { n: noNumber })}</Text>
          </View>
        )}
        {pos && (
          <View style={{ gap: 8 }}>
            <MapBox points={[pos]} onMove={setPos} fitKey={fitKey} />
            {!noNumber && <Hint>{t('pinHint')}</Hint>}
          </View>
        )}
        {place && (
          <Group>
            <Row title={t('delete')} destructive onPress={remove} />
          </Group>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={s.field}>
    <Text style={s.label}>{label}</Text>
    {children}
  </View>
)

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingBottom: 6 },
  topBtn: { minHeight: R.hit, minWidth: 64, justifyContent: 'center' },
  title: { color: C.text, ...T.headline },
  cancel: { color: C.soft, fontSize: 17 },
  save: { color: C.text, fontWeight: '700', textAlign: 'right' },
  field: { flexDirection: 'row', alignItems: 'center', minHeight: R.row, paddingHorizontal: 16, gap: 12 },
  label: { color: C.muted, fontSize: 16, width: 78 },
  input: { flex: 1, minHeight: R.row, color: C.text, fontSize: 17, paddingVertical: 0 },
  note: { flexDirection: 'row', gap: 10, backgroundColor: C.surface, borderRadius: R.group, padding: 14 },
  noteText: { flex: 1, color: C.soft, fontSize: 15, lineHeight: 21 },
})
