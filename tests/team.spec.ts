import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import TeamView from '../src/views/TeamView.vue'
import { buttonNamed, mountAt, ok, setField, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

function mockApi(): void {
  vi.mocked(api.get).mockImplementation(async (url: string) =>
    url === '/iam/roles' ? ok([{ name: 'OPERATOR' }, { name: 'ADMIN' }]) : ok([]),
  )
}

describe('team', () => {
  it('lists the roles the API returns and invites with the picked one', async () => {
    signInAs('ADMIN')
    mockApi()
    vi.mocked(api.post).mockResolvedValue(ok({}))
    const wrapper = await mountAt('/team', TeamView)

    await buttonNamed(wrapper, 'Invitar al equipo').trigger('click')
    const roleSelect = wrapper
      .findAllComponents({ name: 'VSelect' })
      .find((select) => select.props('label') === 'Rol')!
    expect(roleSelect.props('items')).toEqual([
      { title: 'Operador', value: 'OPERATOR' },
      { title: 'Administrador', value: 'ADMIN' },
    ])
    await setField(wrapper, 'Correo institucional', 'luis@campus.edu.pe')
    await setField(wrapper, 'Rol', 'ADMIN')
    await buttonNamed(wrapper, 'Enviar invitación').trigger('click')

    expect(api.post).toHaveBeenCalledWith('/iam/invitations', {
      institutionId: 3,
      email: 'luis@campus.edu.pe',
      role: 'ADMIN',
    })
    wrapper.unmount()
  })

  it('shows a failed save once, inside the dialog', async () => {
    signInAs('ADMIN')
    mockApi()
    const response = {
      status: 409,
      statusText: '',
      headers: {},
      config: { headers: new AxiosHeaders() },
      data: { status: 409, message: 'Ese correo ya tiene una invitación pendiente.' },
    } as AxiosResponse
    vi.mocked(api.post).mockRejectedValue(
      new AxiosError('conflict', 'ERR_BAD_REQUEST', undefined, undefined, response),
    )
    const wrapper = await mountAt('/team', TeamView)

    await buttonNamed(wrapper, 'Invitar al equipo').trigger('click')
    await setField(wrapper, 'Correo institucional', 'luis@campus.edu.pe')
    await buttonNamed(wrapper, 'Enviar invitación').trigger('click')

    const alerts = [...document.body.querySelectorAll('.v-alert')].filter((alert) =>
      alert.textContent?.includes('Ese correo ya tiene una invitación pendiente.'),
    )
    expect(alerts).toHaveLength(1)

    await buttonNamed(wrapper, 'Cancelar').trigger('click')
    const left = [...document.body.querySelectorAll('.v-alert')].filter((alert) =>
      alert.textContent?.includes('Ese correo ya tiene una invitación pendiente.'),
    )
    expect(left).toHaveLength(0)
    wrapper.unmount()
  })
})
