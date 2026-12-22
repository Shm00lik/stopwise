import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Haptics from 'expo-haptics'
import { router } from 'expo-router'
import { useRef, useState } from 'react'
import { Linking, StyleSheet, Text, View } from 'react-native'
import { readShare } from '@shared/core/share'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Btn } from '@/ui/kit'

/** The camera, looking for a friend's Stopwise QR code. */
export default function Scan() {
  const { t } = useApp()
  const [perm, ask] = useCameraPermissions()
  const [bad, setBad] = useState(false)
  const done = useRef(false)
  if (!perm) return null
  if (!perm.granted)
    return (
      <View style={s.center}>
        <Text style={s.text}>{perm.canAskAgain ? t('scanHelp') : t('camDenied')}</Text>
        <Btn kind="primary" icon="qr" label={perm.canAskAgain ? t('scan') : t('close')} onPress={() => (perm.canAskAgain ? ask() : Linking.openSettings())} />
      </View>
    )
  return (
    <View style={s.root}>
      <CameraView
        style={StyleSheet.absoluteFill}
        facing="back"
        barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
        onBarcodeScanned={({ data }) => {
          if (done.current) return
          if (readShare(data)) {
            done.current = true
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            router.replace({ pathname: '/add-shared', params: { link: data } })
          } else setBad(true)
        }}
      />
      <View style={s.frame} />
      <Text style={[s.text, s.help]}>{bad ? t('notStopwise') : t('scanHelp')}</Text>
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center', gap: 20, padding: 30 },
  text: { color: C.text, fontSize: 18, textAlign: 'center' },
  frame: { width: 240, height: 240, borderRadius: 32, borderWidth: 4, borderColor: '#fff' },
  help: { position: 'absolute', bottom: 80, backgroundColor: '#000a', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 16, overflow: 'hidden' },
})
