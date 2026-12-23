import { Children, Fragment, type ReactNode } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { useApp } from '@/lib/state'
import { C, R, T } from '@/lib/theme'
import { Icon } from './Icon'

/** An inset grouped list: rows on one rounded surface with hairline separators, the shape iOS and Android both use for settings-like content. */
export function Group({ header, footer, children }: { header?: string; footer?: string; children: ReactNode }) {
  const rows = Children.toArray(children).filter(Boolean)
  return (
    <View style={{ gap: 6 }}>
      {header ? <Text style={s.header}>{Platform.OS === 'ios' ? header.toLocaleUpperCase() : header}</Text> : null}
      <View style={s.group}>
        {rows.map((r, i) => (
          <Fragment key={i}>
            {i > 0 && <View style={s.sep} />}
            {r}
          </Fragment>
        ))}
      </View>
      {footer ? <Text style={s.footer}>{footer}</Text> : null}
    </View>
  )
}

/** The disclosure arrow: points the way "forward" goes in the current language. */
export function Chevron({ color = C.faint }: { color?: string }) {
  const { dir } = useApp()
  return (
    <View style={{ transform: [{ rotate: dir.direction === 'rtl' ? '90deg' : '-90deg' }] }}>
      <Icon name="down" size={18} color={color} />
    </View>
  )
}

export function Row({
  title, subtitle, value, left, right, onPress, onLongPress, chevron, destructive, disabled, label,
}: {
  title: string
  subtitle?: string
  value?: string
  left?: ReactNode
  right?: ReactNode
  onPress?: () => void
  onLongPress?: () => void
  chevron?: boolean
  destructive?: boolean
  disabled?: boolean
  label?: string
}) {
  const body = (
    <>
      {left}
      <View style={{ flex: 1 }}>
        <Text style={[s.title, destructive && { color: C.danger }]} numberOfLines={1}>{title}</Text>
        {subtitle ? <Text style={s.subtitle} numberOfLines={1}>{subtitle}</Text> : null}
      </View>
      {value ? <Text style={s.value} numberOfLines={1}>{value}</Text> : null}
      {right}
      {chevron ? <Chevron /> : null}
    </>
  )
  if (!onPress && !onLongPress) return <View style={s.row}>{body}</View>
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? [title, value].filter(Boolean).join(', ')}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      android_ripple={{ color: C.pressed }}
      style={({ pressed }) => [s.row, Platform.OS === 'ios' && pressed && { backgroundColor: C.pressed }, disabled && { opacity: 0.4 }]}
    >
      {body}
    </Pressable>
  )
}

const s = StyleSheet.create({
  header: { color: C.muted, ...T.footnote, paddingHorizontal: 16, fontWeight: '500' },
  footer: { color: C.muted, ...T.footnote, paddingHorizontal: 16, lineHeight: 18 },
  group: { backgroundColor: C.surface, borderRadius: R.group, overflow: 'hidden' },
  sep: { height: StyleSheet.hairlineWidth, backgroundColor: C.separator, marginStart: 16 },
  row: { minHeight: R.row, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  title: { color: C.text, ...T.body },
  subtitle: { color: C.muted, ...T.footnote, marginTop: 1 },
  value: { color: C.muted, ...T.body, maxWidth: '55%' },
})
