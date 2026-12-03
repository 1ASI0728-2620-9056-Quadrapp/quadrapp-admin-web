import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import InstitutionsView from '../src/views/InstitutionsView.vue'
import { directory } from './fixtures'
import { mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

describe('institutions directory', () => {
  it('lists the institutions with status, domains and first administrator', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockResolvedValue(ok(directory))
    const { wrapper } = await mountAt('/institutions', InstitutionsView)

    expect(api.get).toHaveBeenCalledWith('/iam/institutions', { params: {} })
    const table = wrapper.get('[data-test="institutions"]').text()
    expect(table).toContain('Universidad Peruana de Ciencias')
    expect(table).toContain('Activa')
    expect(table).toContain('upc.edu.pe')
    expect(table).toContain('rosa@upc.edu.pe')
    expect(table).toContain('Onboarding')
    expect(table).toContain('Invitación pendiente')
  })

  it('opens a row in the institution detail', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockResolvedValue(ok(directory))
    const { wrapper, router } = await mountAt('/institutions', InstitutionsView)

    await wrapper.get('[data-test="institution-7"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe('/institutions/7'))
  })

  it('opens the 3-step onboarding and reloads the directory after creating', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockResolvedValue(ok(directory))
    vi.mocked(api.post).mockResolvedValue(
      ok({ id: 9, name: 'Universidad Nueva', active: true, createdAt: '', updatedAt: '' }),
    )
    const { wrapper } = await mountAt('/institutions?new=1', InstitutionsView)
    const body = () => document.body

    expect(body().textContent).toContain('Alta en 3 pasos')
    const input = (selector: string) => body().querySelector<HTMLInputElement>(`${selector} input`)!
    const click = async (selector: string) => {
      body().querySelector<HTMLElement>(selector)!.click()
      await flushPromises()
    }
    input('[data-test="name"]').value = 'Universidad Nueva'
    input('[data-test="name"]').dispatchEvent(new Event('input'))
    await click('[data-test="next"]')
    input('[data-test="domain-input"]').value = 'nueva.edu.pe'
    input('[data-test="domain-input"]').dispatchEvent(new Event('input'))
    await click('[data-test="add-domain"]')
    await click('[data-test="next"]')
    input('[data-test="admin-email"]').value = 'ana@nueva.edu.pe'
    input('[data-test="admin-email"]').dispatchEvent(new Event('input'))
    await click('[data-test="submit"]')

    expect(api.post).toHaveBeenCalledWith('/iam/institutions/onboardings', {
      name: 'Universidad Nueva',
      domains: ['nueva.edu.pe'],
      adminEmail: 'ana@nueva.edu.pe',
    })
    expect(api.get).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Universidad Nueva quedó registrada en onboarding. Enviamos la invitación a ana@nueva.edu.pe.')
  })
})
