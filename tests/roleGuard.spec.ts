import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import App from '../src/App.vue'
import { api } from '../src/api'
import { activeSession } from '../src/session'
import { mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

const emptyOverview = {
  serverTime: '2026-12-03T12:00:00Z',
  institutions: 0,
  activeInstitutions: 0,
  onboardingInstitutions: 0,
  parkingLots: 0,
  occupancy: { capacity: 0, free: 0, occupied: 0, unknown: 0 },
  devices: { total: 0, healthy: 0, withIssues: 0, unreachable: 0, lowBattery: 0 },
  alerts: [],
  institutionRows: [],
}

describe('platform role guard', () => {
  it('sends a visitor without session to the login', async () => {
    const { router } = await mountAt('/dashboard', App)
    expect(router.currentRoute.value.name).toBe('login')
  })

  it('lets a PLATFORM_ADMIN session into the dashboard', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockResolvedValue(ok(emptyOverview))
    const { router } = await mountAt('/dashboard', App)
    expect(router.currentRoute.value.name).toBe('dashboard')
  })

  it.each(['ADMIN', 'OPERATOR', 'DRIVER'] as const)(
    'shows a %s session a clear message instead of the console',
    async (role) => {
      signInAs(role)
      const { wrapper, router } = await mountAt('/institutions', App)
      expect(router.currentRoute.value.name).toBe('forbidden')
      expect(wrapper.text()).toContain('Esta consola es solo para administradores de plataforma')
      expect(wrapper.text()).toContain(role)
      expect(api.get).not.toHaveBeenCalled()
    },
  )

  it('signs a session without the role out from the message', async () => {
    signInAs('ADMIN')
    vi.mocked(api.post).mockResolvedValue(ok(null))
    const { wrapper, router } = await mountAt('/dashboard', App)

    await wrapper.get('[data-test="sign-out"]').trigger('click')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/iam/auth/sign-out', { refreshToken: 'refresh-token' })
    expect(activeSession.value).toBeNull()
    expect(router.currentRoute.value.name).toBe('login')
  })

  it('keeps the invitation page public', async () => {
    const { router } = await mountAt('/accept-invitation?token=abc', App)
    expect(router.currentRoute.value.name).toBe('accept-invitation')
  })

  it('after OTP sign-in, routes a non platform session to the message', async () => {
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === '/iam/auth/sign-in') {
        return ok({
          user: { id: 9, institutionId: 3, email: 'op@upc.edu.pe', fullName: 'Op', role: 'OPERATOR', status: 'ACTIVE' },
          accessToken: 'a',
          refreshToken: 'r',
          expiresIn: 900,
          expiresAt: '2026-12-03T12:00:00Z',
        })
      }
      return ok(null)
    })
    const { wrapper, router } = await mountAt('/login', App)

    await wrapper.get('input[type="email"]').setValue('op@upc.edu.pe')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    await wrapper.get('input[autocomplete="one-time-code"]').setValue('123456')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(api.post).toHaveBeenCalledWith('/iam/auth/sign-in', { email: 'op@upc.edu.pe', otpCode: '123456' })
    expect(router.currentRoute.value.name).toBe('forbidden')
    expect(wrapper.text()).toContain('Esta consola es solo para administradores de plataforma')
  })
})
