// @vitest-environment jsdom
// Translations, theme and storage details that every screen relies on.
import { describe, expect, it } from 'vitest'
import { loadPlan, parseImport, savePlan, type Plan } from './core/store'
import { hhmm } from './i18n'
import { applyTheme, getTheme } from './theme'
import i18nSource from './i18n.tsx?raw'

const vars = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()

describe('translations', () => {
  // Parse the two dictionaries out of the source so every key is checked, not only the ones the UI tests touch.
  const dict = (name: 'en' | 'he') => {
    const body = i18nSource.split(new RegExp(`const ${name}[^=]*= \\{`))[1].split('\n}')[0]
    return Object.fromEntries([...body.matchAll(/^\s+(\w+): (['"])(.*)\2,$/gm)].map((m) => [m[1], m[3]]))
  }
  const en = dict('en')
  const he = dict('he')

  it('has every English string in Hebrew too, and none empty', () => {
    expect(Object.keys(en).length).toBeGreaterThan(50)
    expect(Object.keys(he).sort()).toEqual(Object.keys(en).sort())
    for (const [k, v] of Object.entries(he)) expect(v, k).not.toBe('')
  })

  it('uses the same placeholders in both languages', () => {
    for (const k of Object.keys(en)) expect(vars(he[k]), k).toEqual(vars(en[k]))
  })

  it('shows times as 24-hour HH:MM', () => {
    expect(hhmm(new Date(2026, 11, 8, 7, 5).getTime())).toBe('07:05')
    expect(hhmm(new Date(2026, 11, 8, 23, 59).getTime())).toBe('23:59')
  })
})

describe('theme', () => {
  it('is dark unless light was chosen, and remembers the choice', () => {
    localStorage.clear()
    expect(getTheme()).toBe('dark')
    const meta = document.head.appendChild(Object.assign(document.createElement('meta'), { name: 'theme-color' }))
    applyTheme('light')
    expect(getTheme()).toBe('light')
    expect(document.documentElement.dataset.theme).toBe('light')
    expect(meta.content).toBe('#f2f2f7')
    applyTheme('dark')
    expect(meta.content).toBe('#000000')
    meta.remove()
  })
})

describe('storage', () => {
  it('treats a corrupted saved plan as no plan', () => {
    localStorage.setItem('stopwise.activePlan', '{broken')
    expect(loadPlan()).toBeNull()
  })

  it('clears the plan when the trip ends', () => {
    savePlan({ step: 1 } as Plan)
    savePlan(null)
    expect(localStorage.getItem('stopwise.activePlan')).toBeNull()
  })

  it('drops unknown fields from imported places', () => {
    const [p] = parseImport(JSON.stringify({ version: 1, places: [{ id: 'a', name: 'A', address: '', lat: 32, lon: 34, evil: '<script>' }] }))
    expect(p).toEqual({ id: 'a', name: 'A', address: '', lat: 32, lon: 34 })
  })

  it('rejects places with coordinates that are not numbers', () => {
    expect(() => parseImport(JSON.stringify({ version: 1, places: [{ id: 'a', name: 'A', address: '', lat: '32', lon: 34 }] }))).toThrow('bad file')
    expect(() => parseImport(JSON.stringify({ version: 1, places: [{ id: 'a', name: 'A', address: '', lat: null, lon: 34 }] }))).toThrow('bad file')
  })
})
