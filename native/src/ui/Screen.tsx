import { useEffect, useState } from 'react'
import { Keyboard, Platform, ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { C } from '@/lib/theme'

/** True while the on-screen keyboard is up. */
export function useKeyboardOpen() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const a = Keyboard.addListener('keyboardDidShow', () => setOpen(true))
    const b = Keyboard.addListener('keyboardDidHide', () => setOpen(false))
    return () => (a.remove(), b.remove())
  }, [])
  return open
}

/**
 * A scrolling page on the dark background. `footer` (the big action button) sits below the scroll area, never over it,
 * and steps aside while the keyboard is up so the list above stays in view.
 */
export function Screen({ children, footer, top = true, scroll, roomForKeyboard }: { children: React.ReactNode; footer?: React.ReactNode; top?: boolean; scroll?: React.RefObject<ScrollViewInstance | null>; roomForKeyboard?: boolean }) {
  const inset = useSafeAreaInsets()
  const keyboard = useKeyboardOpen()
  return (
    <View style={s.root}>
      <ScrollView
        ref={(r) => void (scroll && (scroll.current = r))}
        contentInsetAdjustmentBehavior={top ? 'never' : 'automatic'}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'on-drag' : 'none'}
        contentContainerStyle={{ padding: 20, gap: 18, paddingTop: top ? inset.top + 16 : 16, paddingBottom: roomForKeyboard && keyboard ? 360 : footer ? 20 : inset.bottom + 40 }}
      >
        {children}
      </ScrollView>
      {footer && !keyboard && <View style={[s.footer, { paddingBottom: Math.max(inset.bottom, 12) + 4 }]}>{footer}</View>}
    </View>
  )
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  footer: { paddingHorizontal: 20, paddingTop: 12, backgroundColor: C.bg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.line },
})
