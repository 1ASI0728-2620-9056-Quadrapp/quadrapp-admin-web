import { describe, expect, it } from 'vitest'
import { greeting, incidentCategoryLabel } from '../src/formatters'

describe('incident labels', () => {
  it('names a reported category in Spanish', () => {
    expect(incidentCategoryLabel({ category: 'NO_COMMUNICATION', type: 'USER_REPORT' })).toBe('Sin comunicación')
    expect(incidentCategoryLabel({ category: 'WRONG_DATA', type: 'USER_REPORT' })).toBe('Datos incorrectos')
  })

  it('names an automatic incident by its type in Spanish', () => {
    expect(incidentCategoryLabel({ category: null, type: 'NO_HEARTBEAT' })).toBe('Sin señal del dispositivo')
    expect(incidentCategoryLabel({ category: null, type: 'UNMAPPED_SENSOR' })).toBe('Sensor sin asignar')
  })
})

describe('greeting', () => {
  it('follows the time of day', () => {
    expect(greeting(new Date(2026, 11, 3, 9))).toBe('Buenos días')
    expect(greeting(new Date(2026, 11, 3, 13, 44))).toBe('Buenas tardes')
    expect(greeting(new Date(2026, 11, 3, 20))).toBe('Buenas noches')
  })
})
