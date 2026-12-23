import * as Haptics from 'expo-haptics'
import { Component, type ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { Host as SwiftHost, Button as SwiftButton } from '@expo/ui/swift-ui'
import { buttonStyle, controlSize, disabled as swiftDisabled, frame } from '@expo/ui/swift-ui/modifiers'
import { Host as ComposeHost, Button as ComposeButton, FilledTonalButton, Text as ComposeText } from '@expo/ui/jetpack-compose'
import { fillMaxWidth, height } from '@expo/ui/jetpack-compose/modifiers'
import { C } from '@/lib/theme'
import { Btn } from './kit'

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? this.props.fallback : this.props.children }
}

export type ButtonKind = 'primary' | 'tonal' | 'text' | 'destructive'

/**
 * The system's own button: SwiftUI (glass) on iPhone, Material 3 on Android.
 * primary = the one main action, tonal = a quieter action, text = the quietest, destructive = deletes.
 * If the native view can't load, it falls back to the app's own button.
 */
export function NativeButton({ label, onPress, disabled, kind = 'primary' }: { label: string; onPress: () => void; disabled?: boolean; kind?: ButtonKind }) {
  const press = () => (Haptics.impactAsync(kind === 'primary' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light), onPress())
  const plain = <Btn kind={kind === 'primary' ? 'primary' : kind === 'destructive' ? 'danger' : kind === 'text' ? 'ghost' : 'plain'} label={label} disabled={disabled} onPress={onPress} />
  const text = { fontSize: 17, fontWeight: '600' as const, color: kind === 'primary' ? C.bg : kind === 'destructive' ? C.danger : kind === 'text' ? C.soft : C.text }
  const mods = [fillMaxWidth(), height(52)]
  return (
    <Fallback fallback={plain}>
      {Platform.OS === 'ios' ? (
        <SwiftHost matchContents={{ vertical: true }} colorScheme="dark" style={{ width: '100%' }}>
          <SwiftButton
            label={label}
            onPress={press}
            role={kind === 'destructive' ? 'destructive' : 'default'}
            modifiers={[buttonStyle(kind === 'primary' ? 'glassProminent' : kind === 'text' ? 'borderless' : 'glass'), controlSize('extraLarge'), frame({ maxWidth: 10000 }), swiftDisabled(!!disabled)]}
          />
        </SwiftHost>
      ) : (
        <View style={{ width: '100%' }}>
          <ComposeHost matchContents={{ vertical: true }} style={{ width: '100%' }}>
            {kind === 'primary' ? (
              <ComposeButton onClick={press} enabled={!disabled} colors={{ containerColor: C.text, contentColor: C.bg, disabledContainerColor: '#4b4d7c', disabledContentColor: C.soft }} modifiers={mods}>
                <ComposeText style={text}>{label}</ComposeText>
              </ComposeButton>
            ) : kind === 'tonal' ? (
              <FilledTonalButton onClick={press} enabled={!disabled} colors={{ containerColor: C.raised, contentColor: C.text, disabledContainerColor: C.surface, disabledContentColor: C.faint }} modifiers={mods}>
                <ComposeText style={text}>{label}</ComposeText>
              </FilledTonalButton>
            ) : (
              <FilledTonalButton onClick={press} enabled={!disabled} colors={{ containerColor: '#00000000', contentColor: kind === 'destructive' ? C.danger : C.soft, disabledContainerColor: '#00000000', disabledContentColor: C.faint }} modifiers={mods}>
                <ComposeText style={text}>{label}</ComposeText>
              </FilledTonalButton>
            )}
          </ComposeHost>
        </View>
      )}
    </Fallback>
  )
}
