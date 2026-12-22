import { ScrollView, StyleSheet, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/lib/theme'

/** A scrolling page on the dark background; `footer` floats above the bottom (the big action button). */
export function Screen({ children, footer, top = true }: { children: React.ReactNode; footer?: React.ReactNode; top?: boolean }) {
  const inset = useSafeAreaInsets()
  return (
    <View style={s.root}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ padding: 20, gap: 18, paddingTop: top ? inset.top + 16 : 16, paddingBottom: footer ? 120 : inset.bottom + 40 }}
      >
        {children}
      </ScrollView>
      {footer && <View style={[s.footer, { paddingBottom: Math.max(inset.bottom, 12) + 4 }]}>{footer}</View>}
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  footer: { position: 'absolute', start: 0, end: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg + 'ee' },
})
