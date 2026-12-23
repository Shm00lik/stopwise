import { Platform } from 'react-native'

// The website's "Friends" palette, kept on the phone: dark, one colour per friend.
export const C = {
  bg: '#17182e',
  surface: '#23254a',
  raised: '#2a2c55',
  line: '#3d4075',
  text: '#ffffff',
  soft: '#c9cbe9',
  muted: '#9a9cc9',
  faint: '#6f72a6',
  danger: '#ff8a80',
  ok: '#7be0b0',
  separator: 'rgba(255,255,255,0.12)',
  pressed: 'rgba(255,255,255,0.08)',
}

/** The platform's own shapes and sizes: grouped lists are rounded rectangles, not pills; controls meet 44 pt (iOS) / 48 dp (Android). */
export const R = {
  group: Platform.OS === 'ios' ? 14 : 16,
  row: Platform.OS === 'ios' ? 52 : 56,
  hit: Platform.OS === 'ios' ? 44 : 48,
}

/** Text roles (iOS text styles / Material type scale). The system font is used everywhere, so these follow the user's text size. */
export const T = {
  largeTitle: { fontSize: 34, fontWeight: '700' as const },
  title: { fontSize: 24, fontWeight: '700' as const },
  headline: { fontSize: 17, fontWeight: '600' as const },
  body: { fontSize: 17 },
  callout: { fontSize: 16 },
  footnote: { fontSize: 13 },
  caption: { fontSize: 12 },
}
