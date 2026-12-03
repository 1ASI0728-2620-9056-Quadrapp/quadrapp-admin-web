import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import CalendarView from '../src/views/CalendarView.vue'
import { mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

describe('calendar', () => {
  it('names the zone an event applies to', async () => {
    signInAs('ADMIN')
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === '/parking-lots') return ok([{ id: 1, name: 'Campus Villa', active: true }])
      if (url === '/parking-lots/1/zones') return ok([{ id: 2, parkingLotId: 1, name: 'Zona B', description: null, sortOrder: 1 }])
      if (url === '/calendar-events')
        return ok([
          {
            id: 5,
            parkingLotId: 1,
            zoneId: 2,
            name: 'Feria de empleabilidad',
            type: 'CAMPUS_EVENT',
            impact: 'HIGH',
            status: 'SCHEDULED',
            startAt: '2026-12-10T14:00:00Z',
            endAt: '2026-12-10T20:00:00Z',
          },
        ])
      return ok([])
    })
    const wrapper = await mountAt('/calendar', CalendarView)

    expect(document.body.textContent).toContain('· Zona B')
    expect(document.body.textContent).not.toContain('Zona #2')
    wrapper.unmount()
  })
})
