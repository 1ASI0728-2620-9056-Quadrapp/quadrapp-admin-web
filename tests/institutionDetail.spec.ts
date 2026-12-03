import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import InstitutionDetailView from '../src/views/InstitutionDetailView.vue'
import { directory, institution } from './fixtures'
import { apiError, mountAt, ok, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

const users = [
  { id: 20, institutionId: 7, email: 'rosa@upc.edu.pe', fullName: 'Rosa Díaz', role: 'ADMIN', status: 'ACTIVE', lastLoginAt: null },
  { id: 22, institutionId: 7, email: 'jose@upc.edu.pe', fullName: 'José Ríos', role: 'OPERATOR', status: 'INVITED', lastLoginAt: null },
  { id: 23, institutionId: 7, email: 'eva@upc.edu.pe', fullName: 'Eva Paz', role: 'DRIVER', status: 'ACTIVE', lastLoginAt: null },
]

function mockApi(): void {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/platform/institutions/7') return ok(institution)
    if (url === '/iam/institutions/7/users') return ok(users)
    if (url === '/iam/institutions/7/domains') return ok(directory[0].domains)
    throw apiError(404, 'Not found')
  })
}

describe('institution detail', () => {
  it('renders lots, staff and the devices summary of the institution', async () => {
    signInAs('PLATFORM_ADMIN')
    mockApi()
    const { wrapper } = await mountAt('/institutions/7', InstitutionDetailView)

    expect(api.get).toHaveBeenCalledWith('/platform/institutions/7')
    expect(api.get).toHaveBeenCalledWith('/iam/institutions/7/users')
    expect(api.get).toHaveBeenCalledWith('/iam/institutions/7/domains')
    expect(wrapper.text()).toContain('Universidad Peruana de Ciencias')

    const lots = wrapper.get('[data-test="lots"]').text()
    expect(lots).toContain('Sótano Monterrico')
    expect(lots).toContain('38%')
    expect(lots).toContain('Playa San Isidro')
    expect(lots).toContain('Inactivo')

    const staff = wrapper.get('[data-test="staff"]').text()
    expect(staff).toContain('rosa@upc.edu.pe')
    expect(staff).toContain('Administrador')
    expect(staff).toContain('jose@upc.edu.pe')
    expect(staff).toContain('Invitación pendiente')
    expect(staff).not.toContain('eva@upc.edu.pe')
    expect(wrapper.text()).toContain('1 conductor registrado')

    const devices = wrapper.get('[data-test="devices-summary"]').text()
    expect(devices).toContain('40')
    expect(devices).toContain('36 operativos')
    expect(devices).toContain('3 sin comunicación')
    expect(devices).toContain('1 con batería baja')
    expect(wrapper.get('[data-test="domains"]').text()).toContain('upc.edu.pe')
    expect(wrapper.get('[data-test="open-devices"]').attributes('href')).toBe('/devices?institutionId=7')
  })

  it('explains a missing institution', async () => {
    signInAs('PLATFORM_ADMIN')
    vi.mocked(api.get).mockRejectedValue(apiError(404, 'Institution not found.'))
    const { wrapper } = await mountAt('/institutions/99', InstitutionDetailView)

    expect(wrapper.text()).toContain('No encontramos esta universidad.')
    expect(wrapper.find('[data-test="lots"]').exists()).toBe(false)
  })
})
