import { Stack } from 'expo-router'
import { C } from '@/lib/theme'

/** The Plan tab is its own native stack, so it gets the system's large title and built-in search bar. */
export default function PlacesStack() {
  return (
    <Stack
      screenOptions={{
        headerLargeTitle: true,
        headerLargeTitleShadowVisible: false,
        headerShadowVisible: false,
        headerStyle: { backgroundColor: C.bg },
        headerLargeStyle: { backgroundColor: C.bg },
        headerTintColor: '#fff',
        headerTitleStyle: { color: '#fff' },
        headerLargeTitleStyle: { color: '#fff' },
        contentStyle: { backgroundColor: C.bg },
      }}
    />
  )
}
