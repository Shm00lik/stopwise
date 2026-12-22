import { icons } from './iconPaths'

export type IconName = keyof typeof icons

export const Icon = ({ name, size = 22 }: { name: IconName; size?: number }) => {
  const i = icons[name]
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" {...(i.solid
      ? { fill: 'currentColor', fillRule: i.evenodd ? 'evenodd' : 'nonzero', stroke: i.evenodd ? 'none' : 'currentColor', strokeWidth: 1.5, strokeLinejoin: 'round' }
      : { fill: 'none', stroke: 'currentColor', strokeWidth: 2.6, strokeLinecap: 'round', strokeLinejoin: 'round' })}>
      <path d={i.d} />
    </svg>
  )
}
