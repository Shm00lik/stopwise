import * as Haptics from 'expo-haptics'
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native'
import { friendColor, initial } from '@shared/core/friends'
import { C } from '@/lib/theme'
import { Icon, type IconName } from './Icon'

/** A friend's round coloured initial. */
export function Avatar({ id, name, size = 44, children }: { id?: string; name: string; size?: number; children?: React.ReactNode }) {
  return (
    <View style={[s.avatar, { width: size, height: size, borderRadius: size / 2, backgroundColor: id || name ? friendColor(id ?? name) : C.raised }]}>
      {children ?? <Text style={[s.avatarText, { fontSize: size * 0.46 }]}>{initial(name)}</Text>}
    </View>
  )
}

/** The big, easy-to-tap button: icon and words together. */
export function Btn({
  label, icon, onPress, kind = 'plain', disabled, color, style,
}: {
  label: string
  icon?: IconName
  onPress: () => void
  kind?: 'primary' | 'plain' | 'ghost' | 'danger'
  disabled?: boolean
  color?: string
  style?: StyleProp<ViewStyle>
}) {
  const bg = kind === 'primary' ? (disabled ? '#4b4d7c' : C.text) : kind === 'plain' ? C.raised : 'transparent'
  const fg = kind === 'primary' ? (disabled ? C.soft : C.bg) : kind === 'danger' ? C.danger : C.text
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={() => (Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light), onPress())}
      style={({ pressed }) => [s.btn, { backgroundColor: color ?? bg, opacity: disabled && kind !== 'primary' ? 0.4 : pressed ? 0.75 : 1 }, kind === 'ghost' && { borderWidth: 1, borderColor: C.line }, style]}
    >
      {icon && <Icon name={icon} size={24} color={fg} />}
      <Text style={[s.btnText, { color: color ? C.bg : fg }]}>{label}</Text>
    </Pressable>
  )
}

export function IconBtn({ icon, label, onPress, disabled, size = 26 }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; size?: number }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} hitSlop={8} onPress={onPress} style={({ pressed }) => [s.iconBtn, { opacity: disabled ? 0.3 : pressed ? 0.6 : 1 }]}>
      <Icon name={icon} size={size} color={C.soft} />
    </Pressable>
  )
}

export const Hint = ({ children, error }: { children: React.ReactNode; error?: boolean }) => (
  <Text style={[s.hint, error && { color: C.danger }]}>{children}</Text>
)

const s = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  avatarText: { color: '#17182e', fontWeight: '700' },
  btn: { minHeight: 56, borderRadius: 28, paddingHorizontal: 22, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  btnText: { fontSize: 18, fontWeight: '600' },
  iconBtn: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  hint: { color: C.muted, fontSize: 15, lineHeight: 21 },
})
