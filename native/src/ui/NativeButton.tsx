import * as Haptics from 'expo-haptics'
import { Component, type ReactNode } from 'react'
import { Platform, View } from 'react-native'
import { Host as SwiftHost, Button as SwiftButton } from '@expo/ui/swift-ui'
import { buttonStyle, controlSize, disabled as swiftDisabled, frame } from '@expo/ui/swift-ui/modifiers'
import { Host as ComposeHost, Button as ComposeButton, Text as ComposeText } from '@expo/ui/jetpack-compose'
import { fillMaxWidth, height } from '@expo/ui/jetpack-compose/modifiers'
import { C } from '@/lib/theme'
import { Btn } from './kit'

class Fallback extends Component<{ fallback: ReactNode; children: ReactNode }, { bad: boolean }> {
  state = { bad: false }
  static getDerivedStateFromError() { return { bad: true } }
  render() { return this.state.bad ? this.props.fallback : this.props.children }
}

/**
 * The main action as the system's own button: a SwiftUI (glass) button on iPhone, a Material 3 button on Android.
 * If the native view can't load, it falls back to the app's own button.
 */
export function NativeButton({ label, onPress, disabled }: { label: string; onPress: () => void; disabled?: boolean }) {
  const press = () => (Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium), onPress())
  const plain = <Btn kind="primary" label={label} disabled={disabled} onPress={onPress} />
  return (
    <Fallback fallback={plain}>
      {Platform.OS === 'ios' ? (
        <SwiftHost matchContents={{ vertical: true }} colorScheme="dark" style={{ width: '100%' }}>
          <SwiftButton label={label} onPress={press} modifiers={[buttonStyle('glassProminent'), controlSize('extraLarge'), frame({ maxWidth: 10000 }), swiftDisabled(!!disabled)]} />
        </SwiftHost>
      ) : (
        <View style={{ width: '100%' }}>
          <ComposeHost matchContents={{ vertical: true }} style={{ width: '100%' }}>
            <ComposeButton onClick={press} enabled={!disabled} colors={{ containerColor: C.text, contentColor: C.bg, disabledContainerColor: '#4b4d7c', disabledContentColor: C.soft }} modifiers={[fillMaxWidth(), height(56)]}>
              <ComposeText style={{ fontSize: 18, fontWeight: '600' }}>{label}</ComposeText>
            </ComposeButton>
          </ComposeHost>
        </View>
      )}
    </Fallback>
  )
}
