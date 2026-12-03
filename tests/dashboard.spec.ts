import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import DashboardView from '../src/views/DashboardView.vue'
import { overview } from './fixtures'
import { apiError, mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

describe('platform dashboard', () => {
  it('renders the platform overview KPIs, alerts and institutions', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockResolvedValue(ok(overview))
    const { wrapper } = await mountAt('/dashboard', DashboardView)

    expect(api.get).toHaveBeenCalledWith('/platform/overview')
    const kpis = wrapper.get('[data-test="kpis"]').text()
    expect(kpis).toContain('3')
    expect(kpis).toContain('2 activas · 1 en onboarding')
    expect(kpis).toContain('4')
    expect(kpis).toContain('35%')
    expect(kpis).toContain('70 ocupados de 200')
    expect(kpis).toContain('6')
    expect(kpis).toContain('4 sin comunicación · 2 con batería baja')
    expect(wrapper.get('[data-test="alerts"]').text()).toContain('GW-UPC-01')
    const rows = wrapper.get('[data-test="institution-rows"]').text()
    expect(rows).toContain('Universidad Peruana de Ciencias')
    expect(rows).toContain('Onboarding')
  })

  it('shows the API error instead of invented data', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockRejectedValue(apiError(500, 'An unexpected error occurred.'))
    const { wrapper } = await mountAt('/dashboard', DashboardView)

    expect(wrapper.text()).toContain('An unexpected error occurred.')
    expect(wrapper.find('[data-test="kpis"]').exists()).toBe(false)
  })
})
