export type Theme = 'dark' | 'light'

const KEY = 'stopwise.theme'
const bar = { dark: '#000000', light: '#f2f2f7' }

export const getTheme = (): Theme => (localStorage.getItem(KEY) === 'light' ? 'light' : 'dark') // dark by default

export function applyTheme(t: Theme) {
  localStorage.setItem(KEY, t)
  document.documentElement.dataset.theme = t
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bar[t])
}
