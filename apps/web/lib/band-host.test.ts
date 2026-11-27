import { describe, expect, test } from 'bun:test'

import {
  bandHandleFromHost,
  bandOrigin,
  personalBand,
  suggestBandHandle,
} from './band-host'

describe('bandHandleFromHost', () => {
  test('reads the handle off a band subdomain', () => {
    const appHost = 'shrutibook.com'
    expect(
      bandHandleFromHost({ host: 'jai-achala.shrutibook.com', appHost }),
    ).toBe('jai-achala')
    expect(
      bandHandleFromHost({ host: 'Jai-Achala.ShrutiBook.com', appHost }),
    ).toBe('jai-achala')
    expect(
      bandHandleFromHost({
        host: 'demo.localhost:3000',
        appHost: 'localhost:3000',
      }),
    ).toBe('demo')
  })

  test('is null for the app itself and anything deeper or foreign', () => {
    const appHost = 'shrutibook.com'
    expect(bandHandleFromHost({ host: 'shrutibook.com', appHost })).toBeNull()
    expect(
      bandHandleFromHost({ host: 'jai.achala.shrutibook.com', appHost }),
    ).toBeNull()
    expect(
      bandHandleFromHost({ host: 'evilshrutibook.com', appHost }),
    ).toBeNull()
    expect(
      bandHandleFromHost({
        host: 'demo.localhost:3001',
        appHost: 'localhost:3000',
      }),
    ).toBeNull()
  })
})

describe('bandOrigin', () => {
  test('puts the handle in front of the app host, keeping the port', () => {
    expect(
      bandOrigin({ handle: 'demo', appUrl: 'http://localhost:3000' }),
    ).toBe('http://demo.localhost:3000')
    expect(
      bandOrigin({ handle: 'jai-achala', appUrl: 'https://shrutibook.com/' }),
    ).toBe('https://jai-achala.shrutibook.com')
  })
})

describe('suggestBandHandle', () => {
  test('makes a handle from a name', () => {
    expect(suggestBandHandle({ from: 'Jai Achala!' })).toBe('jai-achala')
    expect(suggestBandHandle({ from: 'Café  Kīrtan' })).toBe('cafe-kirtan')
  })
})

describe('personalBand', () => {
  test('names the band after its maker, under a placeholder handle', () => {
    const band = personalBand({ name: 'Ada Lovelace', email: 'ada@x.com' })
    expect(band.name).toBe("Ada Lovelace's band")
    expect(band.handle).toMatch(/^ada-lovelace-[a-z0-9]{6}$/)
  })

  test('falls back to the email when there is no name', () => {
    const band = personalBand({ name: ' ', email: 'kirtan@x.com' })
    expect(band.name).toBe("kirtan's band")
    expect(band.handle).toMatch(/^kirtan-[a-z0-9]{6}$/)
  })
})
