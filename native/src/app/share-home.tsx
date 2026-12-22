import * as Clipboard from 'expo-clipboard'
import { router } from 'expo-router'
import { useMemo, useState } from 'react'
import { Share, StyleSheet, Text, View } from 'react-native'
import Svg, { Path } from 'react-native-svg'
import { encode } from 'uqr'
import { shareLink } from '@shared/core/share'
import { useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Icon } from '@/ui/Icon'
import { Btn } from '@/ui/kit'

// The link opens the Stopwise website for someone without the app, and the app's own scanner reads it too.
const SITE = 'https://shm00lik.github.io/stopwise/'

/** A QR code is a grid of dark squares: one SVG path, crisp at any size. */
function Qr({ text }: { text: string }) {
  const { data, size } = useMemo(() => encode(text, { ecc: 'H' }), [text]) // high error correction: the house in the middle hides some squares
  const d = data.flatMap((row, y) => row.map((on, x) => (on ? `M${x} ${y}h1v1h-1z` : ''))).join('')
  return (
    <Svg width={250} height={250} viewBox={`-2 -2 ${size + 4} ${size + 4}`}>
      <Path d={d} fill="#17182e" />
    </Svg>
  )
}

export default function ShareHome() {
  const { t, home } = useApp()
  const [copied, setCopied] = useState(false)
  if (!home) return null
  const link = shareLink(SITE, home)
  return (
    <View style={s.root}>
      <Text style={s.title}>{t('homeOf', { name: home.name })}</Text>
      <Text style={s.hint}>{t('scanHint')}</Text>
      <View style={s.qr}>
        <Qr text={link} />
        <View style={s.logo}><Icon name="home" size={26} color={C.bg} /></View>
      </View>
      <View style={s.row}>
        <Btn
          icon="share"
          label={copied ? t('linkCopied') : t('sendLink')}
          style={{ flex: 1 }}
          onPress={async () => {
            try {
              await Share.share({ message: link, url: link, title: t('homeOf', { name: home.name }) })
            } catch {
              await Clipboard.setStringAsync(link)
              setCopied(true)
            }
          }}
        />
        <Btn label={t('close')} style={{ flex: 1 }} onPress={() => router.back()} />
      </View>
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 24, gap: 16, alignItems: 'center', backgroundColor: C.surface },
  title: { color: C.text, fontSize: 24, fontWeight: '700', marginTop: 12 },
  hint: { color: C.soft, fontSize: 16, textAlign: 'center' },
  qr: { backgroundColor: '#fff', borderRadius: 24, padding: 14, alignItems: 'center', justifyContent: 'center' },
  logo: { position: 'absolute', width: 50, height: 50, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: 12, alignSelf: 'stretch' },
})
