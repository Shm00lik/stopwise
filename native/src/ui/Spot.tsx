import { View } from 'react-native'

// The tour points at real controls: each one registers its view here under a name, the tour measures it.
export type Measurable = { measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => void }
export const spots = new Map<string, Measurable>()

export function Spot({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <View ref={(v) => void (v ? spots.set(id, v) : spots.delete(id))} collapsable={false}>
      {children}
    </View>
  )
}
