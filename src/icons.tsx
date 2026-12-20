// Our own chunky, rounded icons on a 24px grid (design D): 2.6 strokes, or solid shapes with cut-outs. No emoji, no icon library.
const line = (d: string) => ({ d, solid: false as const })
const solid = (d: string, evenodd = true) => ({ d, solid: true as const, evenodd })

const icons = {
  route: solid('M5 11.5 6.8 6.6A2 2 0 0 1 8.7 5.3h6.6a2 2 0 0 1 1.9 1.3l1.8 4.9a2.5 2.5 0 0 1 1.5 2.3V17a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17v-3.2A2.5 2.5 0 0 1 5 11.5ZM7.6 13a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8ZM16.4 13a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8Z'),
  people: solid('M9 5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7ZM2.8 19.5a6.2 6.2 0 0 1 12.4 0ZM16.5 6.7a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6ZM15.5 14.2a5 5 0 0 1 6 5.3h-4.4a8 8 0 0 0-1.6-5.3Z', false),
  pin: solid('M12 21.5c-1 0-7.5-6-7.5-11.5a7.5 7.5 0 0 1 15 0c0 5.5-6.5 11.5-7.5 11.5ZM12 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z'),
  flag: solid('M12 21.5c-1 0-7.5-6-7.5-11.5a7.5 7.5 0 0 1 15 0c0 5.5-6.5 11.5-7.5 11.5ZM12 7.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6Z'), // the destination is a pin
  me: solid('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM12 6.6a5.4 5.4 0 1 1 0 10.8 5.4 5.4 0 0 1 0-10.8ZM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z'),
  plus: line('M12 5v14M5 12h14'),
  up: line('m6 14.5 6-6 6 6'),
  down: line('m6 9.5 6 6 6-6'),
  back: line('m14.5 6-6 6 6 6'),
  locate: line('M12 19a7 7 0 1 0 0-14 7 7 0 0 0 0 14ZM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM12 2v2M12 20v2M2 12h2M20 12h2'),
  check: line('m5.5 12.5 4.5 4.5 8.5-9'),
  nav: solid('M12 3.5 19.5 20.5 12 16.5 4.5 20.5 12 3.5Z', false),
  share: line('M12 15V3.5M8 7.5l4-4 4 4M5 13v5.5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V13'),
  globe: line('M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3Z'),
  edit: line('M4.5 19.5h3.8L19 8.8 15.2 5 4.5 15.7v3.8ZM13 7.2l3.8 3.8'),
  home: solid('M12 3.2 2.8 11h2.7v8.3c0 .8.7 1.5 1.5 1.5h3.5v-5.3h3v5.3H17c.8 0 1.5-.7 1.5-1.5V11h2.7Z', false),
  qr: line('M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2.5M20 14v2.5M14 18v2h6v-2'),
  phone: solid('M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2c.3-.3.7-.4 1-.2 1.1.4 2.3.6 3.6.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1A17 17 0 0 1 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.5.6 3.6.1.3 0 .7-.2 1Z', false),
  help: line('M9.2 9.2a3 3 0 1 1 4.5 2.6c-1 .7-1.7 1.3-1.7 2.6M12 18.2v.1'),
  x: line('m6.5 6.5 11 11M17.5 6.5l-11 11'),
}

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
