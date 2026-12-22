import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { en, he, type Key } from './strings'

export type { Key }

export type Lang = 'he' | 'en'
const dicts = { en, he }
type T = (key: Key, vars?: Record<string, string | number>) => string
const Ctx = createContext<{ lang: Lang; setLang: (l: Lang) => void; t: T }>(null!)

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(
    () => (localStorage.getItem('stopwise.lang') as Lang) ?? (navigator.language.startsWith('he') ? 'he' : 'en'),
  )
  useEffect(() => {
    localStorage.setItem('stopwise.lang', lang)
    document.documentElement.lang = lang
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr'
  }, [lang])
  const t: T = (key, vars) =>
    dicts[lang][key].replace(/\{(\w+)\}/g, (_, v: string) => String(vars?.[v] ?? `{${v}}`))
  return <Ctx.Provider value={{ lang, setLang, t }}>{children}</Ctx.Provider>
}

export const useLang = () => useContext(Ctx)

export const hhmm = (ms: number) =>
  new Date(ms).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false })
