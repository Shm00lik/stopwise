/** Every friend gets a colour from this palette, picked by hashing the place id: stable, nothing stored. */
export const PALETTE = ['#ff8f7e', '#6ec1ff', '#c6a8ff', '#7be0b0', '#ffd36e', '#ff9fc8', '#7fe3e0', '#ffb072']

export function friendColor(id: string): string {
  let h = 0
  for (const ch of id) h = (Math.imul(h, 31) + ch.charCodeAt(0)) >>> 0
  return PALETTE[h % PALETTE.length]
}

export const initial = (name: string) => [...name.trim()][0] ?? '?'
