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
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Btn, Hint } from '@/ui/kit'
import { MapBox } from '@/ui/MapBox'


/** Add or edit a place (or your home): the system's modal sheet. */
export default function PlaceEditor() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const { t, lang, places, setPlaces, home, setHome } = useApp()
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

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: C.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={s.top}>
        <Pressable accessibilityRole="button" hitSlop={10} onPress={() => router.back()}>
          <Text style={s.cancel}>{t('cancel')}</Text>
        </Pressable>
        <Text style={s.title}>{isHome ? t('myHome') : place ? t('editPlace') : t('addPlace')}</Text>
        <Pressable accessibilityRole="button" hitSlop={10} disabled={!name.trim() || !pos || badPhone} onPress={save}>
          <Text style={[s.cancel, s.save, (!name.trim() || !pos || badPhone) && { opacity: 0.35 }]}>{t('save')}</Text>
        </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, gap: 14, paddingBottom: inset.bottom + 40 }}>
        <Btn icon="people" label={t('pickContact')} onPress={pickContact} />
        {note !== '' && <Hint>{note}</Hint>}
        <Field label={t('name')}>
          <TextInput style={s.input} value={name} onChangeText={setName} placeholder={isHome ? t('homeNamePh') : t('namePh')} placeholderTextColor={C.faint} autoFocus={!place} />
        </Field>
        <Field label={t('phone')}>
          <TextInput style={[s.input, { writingDirection: 'ltr', textAlign: 'left' }]} value={phone} onChangeText={setPhone} keyboardType="phone-pad" textContentType={isHome ? 'telephoneNumber' : 'none'} />
        </Field>
        {numbers.length > 0 && (
          <View style={{ gap: 8 }}>
            <Hint>{t('pickNumber')}</Hint>
            {numbers.map((n) => (
              <Btn key={n} icon="phone" label={n} onPress={() => (setPhone(n), setNumbers([]))} />
            ))}
          </View>
        )}
        <Hint error={badPhone}>{badPhone ? t('badPhone') : t(isHome ? 'homePhoneHint' : 'phoneHint')}</Hint>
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
        {hits && hits.length > 0 && (
          <View style={s.hits}>
            {hits.map((h, i) => (
              <Pressable key={i} accessibilityRole="button" onPress={() => pick(h)} style={s.hit}>
                <Icon name="pin" size={20} color={C.muted} />
                <Text style={s.hitText}>{h.label}</Text>
                {missingNumber(address, h) && <Text style={s.em}>{t('street')}</Text>}
              </Pressable>
            ))}
          </View>
        )}
        {msg !== '' && <Hint>{msg}</Hint>}
        <Btn icon="locate" disabled={locating} label={locating ? t('locating') : t('useHere')} onPress={useHere} />
        {noNumber !== '' && (
          <View style={s.note}>
            <Icon name="pin" size={20} color={C.soft} />
            <Text style={s.noteText}>{t('noNumber', { n: noNumber })}</Text>
          </View>
        )}
        {pos && (
          <>
            <MapBox points={[pos]} onMove={setPos} fitKey={fitKey} />
            {!noNumber && <Hint>{t('pinHint')}</Hint>}
          </>
        )}
        {place && <Btn kind="danger" label={t('delete')} onPress={remove} />}
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const Field = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <View style={{ gap: 6 }}>
    <Text style={s.label}>{label}</Text>
    {children}
  </View>
)

const s = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, paddingBottom: 6 },
  title: { color: C.text, fontSize: 18, fontWeight: '700' },
  cancel: { color: C.soft, fontSize: 17, fontWeight: '600' },
  save: { color: C.text, fontWeight: '800' },
  label: { color: C.muted, fontSize: 15, fontWeight: '600', paddingHorizontal: 8 },
  input: { minHeight: 56, borderRadius: 28, backgroundColor: C.surface, paddingHorizontal: 20, color: C.text, fontSize: 18 },
  hits: { backgroundColor: C.surface, borderRadius: 24, overflow: 'hidden' },
  hit: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: 16 },
  hitText: { flex: 1, color: C.text, fontSize: 17 },
  em: { color: C.muted, fontSize: 14, fontStyle: 'italic' },
  note: { flexDirection: 'row', gap: 10, backgroundColor: C.surface, borderRadius: 20, padding: 14 },
  noteText: { flex: 1, color: C.soft, fontSize: 15, lineHeight: 21 },
})
