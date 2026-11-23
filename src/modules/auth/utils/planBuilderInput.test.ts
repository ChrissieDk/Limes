import { describe, expect, it } from 'vitest'
import {
  describeUnits,
  formatUnits,
  inferDataUnit,
  parseServiceInput,
  preferredDataUnit,
  randsForServiceUnits,
  unitsForRands,
} from './planBuilderInput'

describe('parseServiceInput', () => {
  it.each([
    ['DATA', '2GB', 2048],
    ['DATA', '2 gb', 2048],
    ['DATA', '1,5gb', 1536],
    ['DATA', '500MB', 500],
    ['WHATSAPP', '500mb', 500],
    ['VOICE', '100 min', 100],
    ['VOICE', '100', 100],
    ['SMS', '50 SMS', 50],
    ['AIRTIME', 'R100', 100],
    ['AIRTIME', '100', 100],
  ] as const)('%s %j → %d', (service, text, units) => {
    expect(parseServiceInput(service, text)).toBe(units)
  })

  it('reads bare data numbers by size: small = GB, large = MB', () => {
    expect(parseServiceInput('DATA', '2')).toBe(2048)
    expect(parseServiceInput('DATA', '1.5')).toBe(1536)
    expect(parseServiceInput('DATA', '25')).toBe(25600)
    expect(parseServiceInput('WHATSAPP', '500')).toBe(500)
    expect(inferDataUnit('500')).toBe('MB')
    expect(inferDataUnit('2')).toBe('GB')
    expect(inferDataUnit('50gb')).toBe('GB')
    expect(inferDataUnit('5 mb')).toBe('MB')
  })

  it.each([
    ['DATA', 'lots'],
    ['DATA', '2tb'],
    ['VOICE', '-5'],
    ['SMS', '10gb'],
    ['AIRTIME', ''],
  ] as const)('rejects %s %j', (service, text) => {
    expect(parseServiceInput(service, text)).toBeNull()
  })
})

describe('randsForServiceUnits', () => {
  it('rounds up so the customer gets at least what they asked for', () => {
    // Builder data uses the WhatsApp tiers: 500MB R30, 1GB R40, 2GB R80.
    expect(randsForServiceUnits('DATA', 500)).toBe(30)
    expect(randsForServiceUnits('DATA', 1024)).toBe(40)
    expect(randsForServiceUnits('DATA', 2048)).toBe(80)
    expect(randsForServiceUnits('VOICE', 100)).toBe(59)
    expect(randsForServiceUnits('SMS', 50)).toBe(13)
    expect(randsForServiceUnits('AIRTIME', 100)).toBe(100)
  })

  it('shows back the amount that was typed', () => {
    const roundTrip = (service: 'DATA' | 'WHATSAPP' | 'VOICE', units: number) =>
      describeUnits(service, unitsForRands(service, randsForServiceUnits(service, units)))
    expect(roundTrip('DATA', 2048)).toBe('2 GB')
    expect(roundTrip('WHATSAPP', 500)).toBe('500 MB')
    expect(roundTrip('VOICE', 100)).toBe('100 min')
  })
})

describe('field display', () => {
  it('shows data in the chosen unit', () => {
    const mb = unitsForRands('DATA', 80)
    expect(formatUnits('DATA', mb, 'GB')).toBe('2')
    expect(formatUnits('DATA', mb, 'MB')).toBe('2072')
    expect(formatUnits('VOICE', unitsForRands('VOICE', 59), 'MB')).toBe('100')
  })

  it('prefers GB from about 1GB', () => {
    expect(preferredDataUnit(500)).toBe('MB')
    expect(preferredDataUnit(1000)).toBe('GB')
  })
})
