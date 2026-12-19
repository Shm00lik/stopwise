import { describe, expect, it } from 'vitest'
import { readShare, shareLink } from './share'

const home = { id: '3f2a9c1e-5b7d-4e8f-a1b2-c3d4e5f6a7b8', name: 'נועם', address: 'הרצל 12, רמת גן', lat: 32.0823456, lon: 34.8123456 }
const BASE = 'https://shm00lik.github.io/stopwise/'

describe('share links', () => {
  it('round-trips a Hebrew place, rounding the pin to about a metre', () => {
    const link = shareLink(BASE, home)
    expect(link.startsWith(BASE + '#add=')).toBe(true)
    expect(link).toMatch(/^[\w:/.#=-]+$/) // nothing a camera app or WhatsApp would mangle
    expect(readShare(link)).toEqual({ ...home, lat: 32.08235, lon: 34.81235 })
  })

  it('is short enough for an easy QR code', () => {
    expect(shareLink(BASE, home).length).toBeLessThan(220)
  })

  it('reads just the hash, and ignores an old hash on the base address', () => {
    const link = shareLink(BASE + '#old', home)
    expect(link.indexOf('#')).toBe(link.lastIndexOf('#'))
    expect(readShare(link.slice(link.indexOf('#')))?.name).toBe('נועם')
    expect(readShare('  ' + link + '  ')?.name).toBe('נועם') // pasted with spaces
  })

  it('carries a phone number when there is one, and old links without one still read', () => {
    const enc = (v: unknown) => '#add=' + btoa(JSON.stringify(v))
    expect(readShare(shareLink(BASE, { ...home, phone: '050-123 4567' }))?.phone).toBe('050-123 4567')
    expect(readShare(shareLink(BASE, home))).not.toHaveProperty('phone')
    expect(readShare(enc(['x', 'Dana', 'a', 32, 34]))).not.toHaveProperty('phone')
    expect(readShare(enc(['x', 'Dana', 'a', 32, 34, '+972 (50) 1234567']))?.phone).toBe('+972 (50) 1234567')
    expect(readShare(enc(['x', 'Dana', 'a', 32, 34, 'call me']))).toBeNull()
    expect(readShare(enc(['x', 'Dana', 'a', 32, 34, '1'.repeat(21)]))).toBeNull()
    expect(readShare(enc(['x', 'Dana', 'a', 32, 34, 504]))).toBeNull()
  })

  it('rejects anything that is not a valid shared place', () => {
    const enc = (v: unknown) => '#add=' + btoa(JSON.stringify(v))
    expect(readShare(BASE)).toBeNull()
    expect(readShare(BASE + '#add=')).toBeNull()
    expect(readShare(BASE + '#add=!!not-base64')).toBeNull()
    expect(readShare(enc({ id: 'x' }))).toBeNull()
    expect(readShare(enc(['x', '', 'a', 32, 34]))).toBeNull() // no name
    expect(readShare(enc(['x', 'Dana', 'a', 'north', 34]))).toBeNull()
    expect(readShare(enc(['x', 'Dana', 'a', 132, 34]))).toBeNull()
    expect(readShare(enc(['x', 'D'.repeat(81), 'a', 32, 34]))).toBeNull()
    expect(readShare(enc(['x', 'Dana', '', 32, 34]))).toEqual({ id: 'x', name: 'Dana', address: '', lat: 32, lon: 34 })
  })
})
