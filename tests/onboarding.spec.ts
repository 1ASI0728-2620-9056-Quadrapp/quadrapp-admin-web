import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import OnboardingStepper from '../src/components/OnboardingStepper.vue'
import { mapOnboardingError } from '../src/onboardingErrors'
import { createAppVuetify } from '../src/plugins/vuetify'
import { apiError, ok } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

const created = { id: 9, name: 'Universidad Peruana de Ciencias', active: true, createdAt: '', updatedAt: '' }

function mountStepper(): VueWrapper {
  return mount(OnboardingStepper, { global: { plugins: [createAppVuetify()] }, attachTo: document.body })
}

async function fillAllSteps(wrapper: VueWrapper, adminEmail = 'rosa@upc.edu.pe'): Promise<void> {
  await wrapper.get('[data-test="name"] input').setValue('  Universidad Peruana de Ciencias ')
  await wrapper.get('[data-test="next"]').trigger('click')
  await wrapper.get('[data-test="domain-input"] input').setValue(' UPC.edu.pe ')
  await wrapper.get('[data-test="add-domain"]').trigger('click')
  await wrapper.get('[data-test="domain-input"] input').setValue('@upcvirtual.edu.pe')
  await wrapper.get('[data-test="add-domain"]').trigger('click')
  await wrapper.get('[data-test="next"]').trigger('click')
  await wrapper.get('[data-test="admin-email"] input').setValue(` ${adminEmail} `)
}

function currentStep(wrapper: VueWrapper): string | undefined {
  return wrapper.get('[data-test="current-step"]').attributes('data-step')
}

describe('onboarding stepper', () => {
  it('sends institution, domains and first admin in one POST after step 3', async () => {
    vi.mocked(api.post).mockResolvedValue(ok(created))
    const wrapper = mountStepper()

    await fillAllSteps(wrapper)
    expect(api.post).not.toHaveBeenCalled()
    await wrapper.get('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(api.post).toHaveBeenCalledTimes(1)
    expect(api.post).toHaveBeenCalledWith('/iam/institutions/onboardings', {
      name: 'Universidad Peruana de Ciencias',
      domains: ['upc.edu.pe', 'upcvirtual.edu.pe'],
      adminEmail: 'rosa@upc.edu.pe',
    })
    expect(wrapper.emitted('created')?.[0]).toEqual([
      created,
      { name: 'Universidad Peruana de Ciencias', domains: ['upc.edu.pe', 'upcvirtual.edu.pe'], adminEmail: 'rosa@upc.edu.pe' },
    ])
  })

  it('does not advance step 1 without a name', async () => {
    const wrapper = mountStepper()
    await wrapper.get('[data-test="next"]').trigger('click')
    expect(currentStep(wrapper)).toBe('1')
    expect(wrapper.text()).toContain('Ingresa el nombre de la universidad.')
  })

  it('does not advance step 2 without a domain', async () => {
    const wrapper = mountStepper()
    await wrapper.get('[data-test="name"] input').setValue('UPC')
    await wrapper.get('[data-test="next"]').trigger('click')
    await wrapper.get('[data-test="next"]').trigger('click')
    expect(currentStep(wrapper)).toBe('2')
    expect(wrapper.text()).toContain('Agrega al menos un dominio de correo.')
  })

  it('rejects an admin email outside the domains without calling the API', async () => {
    const wrapper = mountStepper()
    await fillAllSteps(wrapper, 'rosa@gmail.com')
    await wrapper.get('[data-test="submit"]').trigger('click')
    await flushPromises()
    expect(api.post).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('El correo debe pertenecer a uno de los dominios: upc.edu.pe, upcvirtual.edu.pe.')
  })

  it.each([
    [409, 'Institution name is already registered.', '1', 'Ya existe una universidad con este nombre.'],
    [409, 'Institution domain is already registered.', '2', 'Uno de los dominios ya está registrado.'],
    [409, 'Email is already registered.', '3', 'Este correo ya está registrado en Quadrapp.'],
    [400, 'adminEmail: must be a well-formed email address', '3', 'Ingresa un correo válido.'],
    [422, 'Invalid institution domain.', '2', 'Uno de los dominios no es válido.'],
  ])('maps a %i "%s" to step %s', async (status, message, step, shown) => {
    vi.mocked(api.post).mockRejectedValue(apiError(status, message))
    const wrapper = mountStepper()
    await fillAllSteps(wrapper)
    await wrapper.get('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(currentStep(wrapper)).toBe(step)
    expect(wrapper.text()).toContain(shown)
    expect(wrapper.emitted('created')).toBeUndefined()
  })

  it('shows an unmapped API error as a general message on the current step', async () => {
    vi.mocked(api.post).mockRejectedValue(apiError(422, 'Something else went wrong.'))
    const wrapper = mountStepper()
    await fillAllSteps(wrapper)
    await wrapper.get('[data-test="submit"]').trigger('click')
    await flushPromises()

    expect(currentStep(wrapper)).toBe('3')
    expect(wrapper.get('[data-test="general-error"]').text()).toContain('Something else went wrong.')
  })
})

describe('mapOnboardingError', () => {
  it.each([
    [400, 'name: must not be blank', 'name', 'Ingresa el nombre de la universidad (máximo 150 caracteres).'],
    [400, 'Institution name cannot exceed 150 characters.', 'name', 'Ingresa el nombre de la universidad (máximo 150 caracteres).'],
    [400, 'domains[0]: must not be blank', 'domains', 'Uno de los dominios no es válido.'],
    [400, 'At least one email domain is required.', 'domains', 'Agrega al menos un dominio de correo.'],
    [409, 'Institution domain is already verified by another institution.', 'domains', 'Uno de los dominios ya pertenece a otra universidad.'],
    [400, 'Email domain is not registered.', 'adminEmail', 'El correo debe pertenecer a uno de los dominios de la universidad.'],
    [400, 'Invalid email address.', 'adminEmail', 'Ingresa un correo válido.'],
  ] as const)('maps %i "%s" to %s', (status, message, field, shown) => {
    expect(mapOnboardingError(apiError(status, message))).toEqual({ field, message: shown })
  })

  it('explains a 403 and a 409 without a known message as general errors', () => {
    expect(mapOnboardingError(apiError(403, 'You do not have permission to perform this operation.'))).toEqual({
      field: null,
      message: 'Solo un administrador de plataforma puede dar de alta universidades.',
    })
    expect(mapOnboardingError(apiError(409, 'The requested operation conflicts with existing data.'))).toEqual({
      field: null,
      message: 'El nombre, un dominio o el correo ya están registrados. Revisa los datos.',
    })
  })
})
