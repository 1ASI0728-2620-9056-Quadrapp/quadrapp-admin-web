import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import DevicesView from '../src/views/DevicesView.vue'
import { devicePage, directory } from './fixtures'
import { mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

function mockApi(): void {
  vi.mocked(api.get).mockImplementation(async (url: string) =>
    url === '/iam/institutions' ? ok(directory) : ok(devicePage),
  )
}

function devicesCalls() {
  return vi.mocked(api.get).mock.calls.filter(([url]) => url === '/platform/devices')
}

describe('global IoT inventory', () => {
  it('renders the devices of every institution with their health', async () => {
    signInAs('PLATFORM_ADMIN')
    mockApi()
    const { wrapper } = await mountAt('/devices', DevicesView)

    expect(devicesCalls().at(-1)?.[1]).toEqual({ params: { page: 0, size: 20 } })
    const table = wrapper.get('[data-test="devices"]').text()
    expect(table).toContain('GW-UPC-01')
    expect(table).toContain('Gateway')
    expect(table).toContain('Sin comunicación')
    expect(table).toContain('SN-UPC-0042')
    expect(table).toContain('A-12')
    expect(table).toContain('87%')
    expect(table).toContain('Universidad Peruana de Ciencias')
    expect(wrapper.get('[data-test="counts"]').text()).toContain('1 sin comunicación')
  })

  it('filters by institution and status from the URL', async () => {
    signInAs('PLATFORM_ADMIN')
    mockApi()
    await mountAt('/devices?institutionId=7&status=UNREACHABLE', DevicesView)

    expect(devicesCalls().at(-1)?.[1]).toEqual({
      params: { page: 0, size: 20, institutionId: 7, status: 'UNREACHABLE' },
    })
  })

  it('applies a filter change to the request and the URL', async () => {
    signInAs('PLATFORM_ADMIN')
    mockApi()
    const { wrapper, router } = await mountAt('/devices', DevicesView)

    const view = wrapper.findComponent(DevicesView).vm as unknown as { applyFilters: (f: object) => Promise<void> }
    await view.applyFilters({ institutionId: 8, status: 'LOW_BATTERY' })

    await vi.waitFor(() =>
      expect(router.currentRoute.value.query).toEqual({ institutionId: '8', status: 'LOW_BATTERY' }),
    )
    await vi.waitFor(() =>
      expect(devicesCalls().at(-1)?.[1]).toEqual({
        params: { page: 0, size: 20, institutionId: 8, status: 'LOW_BATTERY' },
      }),
    )
  })
})
