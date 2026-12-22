import Svg, { Path } from 'react-native-svg'
import { icons } from '@shared/iconPaths'

export type IconName = keyof typeof icons

export function Icon({ name, size = 22, color = '#fff' }: { name: IconName; size?: number; color?: string }) {
  const i = icons[name]
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {i.solid ? (
        <Path d={i.d} fill={color} fillRule={i.evenodd ? 'evenodd' : 'nonzero'} stroke={i.evenodd ? 'none' : color} strokeWidth={1.5} strokeLinejoin="round" />
      ) : (
        <Path d={i.d} fill="none" stroke={color} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" />
      )}
    </Svg>
  )
}
