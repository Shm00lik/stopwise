export class NetError extends Error {
  kind: 'offline' | 'down'
  constructor(kind: 'offline' | 'down') {
    super(kind)
    this.kind = kind
  }
}

/** GET JSON from the first URL that answers OK within the timeout; the rest are fallbacks. */
export async function getJson(urls: string[], timeoutMs = 10_000): Promise<any> {
  for (const url of urls) {
    try {
      const ctl = new AbortController() // AbortSignal.timeout is missing on React Native
      const timer = setTimeout(() => ctl.abort(), timeoutMs)
      try {
        const r = await fetch(url, { signal: ctl.signal })
        if (r.ok) return await r.json()
      } finally {
        clearTimeout(timer)
      }
    } catch {
      // try the next server
    }
  }
  throw new NetError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'down')
}
