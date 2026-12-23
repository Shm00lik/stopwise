import { DarkTheme, router, Stack, ThemeProvider } from 'expo-router'
import * as Linking from 'expo-linking'
import * as SplashScreen from 'expo-splash-screen'
import { StatusBar } from 'expo-status-bar'
import { useEffect, useRef } from 'react'
import { View } from 'react-native'
import { readShare } from '@shared/core/share'
import { AppProvider, useApp } from '@/lib/state'
import { C } from '@/lib/theme'
import { Tour } from '@/ui/Tour'

SplashScreen.preventAutoHideAsync()

const theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: C.bg, card: C.bg, primary: C.text, border: C.line } }

export default function Root() {
  return (
    <AppProvider onReady={() => SplashScreen.hideAsync()}>
      <Shell />
    </AppProvider>
  )
}

function Shell() {
  const { plan, t, dir } = useApp()
  const url = Linking.useLinkingURL()
  const opened = useRef(false)

  // Reopening the app in the middle of a trip goes straight back to it.
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    if (plan) setTimeout(() => router.push(plan.driving ? '/drive' : '/result'), 0)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // A friend's QR link opened from outside the app.
  useEffect(() => {
    if (url && readShare(url)) router.push({ pathname: '/add-shared', params: { link: url } })
  }, [url])

  return (
    <ThemeProvider value={theme}>
      <StatusBar style="light" />
      <View style={[{ flex: 1 }, dir]}>
      <Stack screenOptions={{ contentStyle: { backgroundColor: C.bg } }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="result" options={{ title: '', headerTransparent: true, headerBackButtonDisplayMode: 'minimal', headerTintColor: '#fff' }} />
        <Stack.Screen name="pick" options={{ headerShown: false, presentation: 'formSheet', sheetAllowedDetents: [0.55, 1], sheetGrabberVisible: true, contentStyle: { backgroundColor: C.bg } }} />
        <Stack.Screen name="drive" options={{ headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="place" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="add-shared" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="scan" options={{ title: t('scan'), presentation: 'modal', headerTintColor: '#fff' }} />
        <Stack.Screen name="share-home" options={{ headerShown: false, presentation: 'formSheet', sheetAllowedDetents: [0.82], sheetGrabberVisible: true, contentStyle: { backgroundColor: C.surface } }} />
      </Stack>
      <Tour />
      </View>
    </ThemeProvider>
  )
}
