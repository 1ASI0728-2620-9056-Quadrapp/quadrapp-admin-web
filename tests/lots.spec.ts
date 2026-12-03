import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import LotsView from '../src/views/LotsView.vue'
import { mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

const responses: Record<string, unknown> = {
  '/parking-lots': [
    {
      id: 1,
      name: 'Villa',
      address: 'Av. Primavera 2390',
      opensAt: '06:00:00',
      closesAt: '23:00:00',
      active: true,
      saturationThresholdPct: 85,
    },
  ],
  '/parking-lots/1/zones': [{ id: 2, parkingLotId: 1, name: 'Zona A', description: null, sortOrder: 1 }],
  '/parking-lots/1/accesses': [],
  '/zones/2/levels': [{ id: 4, zoneId: 2, name: 'Nivel 1', sortOrder: 1 }],
  '/levels/4/spaces': [
    { id: 7, levelId: 4, label: 'A-01', type: 'STANDARD', posX: null, posY: null, status: 'UNKNOWN', active: true },
    { id: 8, levelId: 4, label: 'A-02', type: 'ACCESSIBLE', posX: null, posY: null, status: 'UNKNOWN', active: true },
  ],
  '/parking-lots/1/space-statuses': [
    { spaceId: 7, zoneId: 2, levelId: 4, status: 'OCCUPIED', unknownReason: null },
    { spaceId: 8, zoneId: 2, levelId: 4, status: 'FREE', unknownReason: null },
  ],
}

describe('lot layout', () => {
  it('shows the live status of each space and the opening hours without seconds', async () => {
    signInAs('ADMIN')
    vi.mocked(api.get).mockImplementation(async (url: string) => ok(responses[url] ?? []))
    const wrapper = await mountAt('/lots', LotsView)
    for (const panel of wrapper.findAll('.v-expansion-panel-title')) await panel.trigger('click')
    await new Promise((resolve) => setTimeout(resolve, 0))

    const text = document.body.textContent ?? ''
    expect(text).toContain('06:00–23:00')
    expect(text).not.toContain('06:00:00')
    expect(text).toContain('A-01 · Ocupado')
    expect(text).toContain('A-02 · Accesible · Libre')
    wrapper.unmount()
  })
})
