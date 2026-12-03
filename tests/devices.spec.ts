import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import DevicesView from '../src/views/DevicesView.vue'
import { buttonNamed, mountAt, ok, setField, signInAs } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn() } }
})

const gateway = {
  id: 9,
  parkingLotId: 1,
  hardwareId: 'GW-01',
  type: 'GATEWAY',
  status: 'OPERATIONAL',
  spaceId: null,
  accessId: null,
  gatewayId: null,
  batteryPct: null,
  lastSeenAt: null,
}

function mockApi(): void {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/parking-lots') return ok([{ id: 1, name: 'Villa', active: true }])
    if (url === '/devices') return ok([gateway])
    return ok([])
  })
  vi.mocked(api.post).mockResolvedValue(ok({}))
}

function field(wrapper: Awaited<ReturnType<typeof mountAt>>, label: string) {
  return wrapper
    .findAllComponents({ name: 'VSelect' })
    .concat(wrapper.findAllComponents({ name: 'VTextField' }))
    .find((candidate) => candidate.props('label') === label)
}

describe('device registration', () => {
  it('links a sensor to one of the lot gateways before it can be registered', async () => {
    signInAs('ADMIN')
    mockApi()
    const wrapper = await mountAt('/devices', DevicesView)

    await buttonNamed(wrapper, 'Registrar dispositivo').trigger('click')
    await setField(wrapper, 'Identificador de hardware', 'SS-01')

    expect(buttonNamed(wrapper, 'Registrar').props('disabled')).toBe(true)
    expect(field(wrapper, 'Gateway')?.props('items')).toEqual([{ title: 'GW-01', value: 9 }])

    await setField(wrapper, 'Gateway', 9)
    expect(buttonNamed(wrapper, 'Registrar').props('disabled')).toBe(false)
    await buttonNamed(wrapper, 'Registrar').trigger('click')

    expect(api.post).toHaveBeenCalledWith(
      '/devices',
      expect.objectContaining({ hardwareId: 'SS-01', type: 'SPACE_SENSOR', gatewayId: 9 }),
    )
    wrapper.unmount()
  })

  it('registers a gateway without a gateway link', async () => {
    signInAs('ADMIN')
    mockApi()
    const wrapper = await mountAt('/devices', DevicesView)

    await buttonNamed(wrapper, 'Registrar dispositivo').trigger('click')
    await setField(wrapper, 'Tipo de dispositivo', 'GATEWAY')
    await setField(wrapper, 'Identificador de hardware', 'GW-02')

    expect(field(wrapper, 'Gateway')).toBeUndefined()
    await buttonNamed(wrapper, 'Registrar').trigger('click')
    expect(api.post).toHaveBeenCalledWith(
      '/devices',
      expect.objectContaining({ hardwareId: 'GW-02', type: 'GATEWAY', gatewayId: null }),
    )
    wrapper.unmount()
  })

  it('opens the form clean after a registration', async () => {
    signInAs('ADMIN')
    mockApi()
    const wrapper = await mountAt('/devices', DevicesView)

    await buttonNamed(wrapper, 'Registrar dispositivo').trigger('click')
    await setField(wrapper, 'Tipo de dispositivo', 'GATEWAY')
    await setField(wrapper, 'Identificador de hardware', 'GW-02')
    await setField(wrapper, 'Versión de firmware (opcional)', '1.2.0')
    await buttonNamed(wrapper, 'Registrar').trigger('click')
    await buttonNamed(wrapper, 'Registrar dispositivo').trigger('click')

    expect(field(wrapper, 'Tipo de dispositivo')?.props('modelValue')).toBe('SPACE_SENSOR')
    expect(field(wrapper, 'Identificador de hardware')?.props('modelValue')).toBe('')
    expect(field(wrapper, 'Versión de firmware (opcional)')?.props('modelValue')).toBe('')
    wrapper.unmount()
  })
})
