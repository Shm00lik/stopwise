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
      const r = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
      if (r.ok) return await r.json()
    } catch {
      // try the next server
    }
  }
  throw new NetError(typeof navigator !== 'undefined' && navigator.onLine === false ? 'offline' : 'down')
}
