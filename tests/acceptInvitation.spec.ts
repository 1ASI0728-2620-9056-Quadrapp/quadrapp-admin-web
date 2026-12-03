import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { api } from '../src/api'
import AcceptInvitationView from '../src/views/AcceptInvitationView.vue'
import { apiError, mountAt, ok } from './helpers'

vi.mock('../src/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../src/api')>()
  return { ...actual, api: { get: vi.fn(), post: vi.fn(), patch: vi.fn() } }
})

const acceptedUser = {
  id: 21,
  institutionId: 8,
  email: 'luis@ups.edu.pe',
  fullName: 'Luis Rojas',
  role: 'ADMIN',
  status: 'ACTIVE',
}

async function accept(wrapper: VueWrapper, fullName = '  Luis Rojas '): Promise<void> {
  await wrapper.get('[data-test="full-name"] input').setValue(fullName)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
}

describe('accept invitation page', () => {
  it('accepts the token of the email link with the full name', async () => {
    vi.mocked(api.post).mockResolvedValue(ok(acceptedUser))
    const { wrapper } = await mountAt('/accept-invitation?token=inv-Tok_123%2B%2F%3D', AcceptInvitationView)

    await accept(wrapper)

    expect(api.post).toHaveBeenCalledWith('/iam/invitation-acceptances', {
      invitationToken: 'inv-Tok_123+/=',
      fullName: 'Luis Rojas',
    })
    const success = wrapper.get('[data-test="accepted"]').text()
    expect(success).toContain('Invitación aceptada')
    expect(success).toContain('luis@ups.edu.pe')
    expect(success).toContain('Descarga la aplicación Quadrapp')
    expect(success).toContain('inicia sesión con tu correo')
  })

  it('requires the full name before calling the API', async () => {
    const { wrapper } = await mountAt('/accept-invitation?token=abc', AcceptInvitationView)
    await accept(wrapper, '   ')
    expect(api.post).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('Ingresa tu nombre completo.')
  })

  it('shows an invalid link without a token and never calls the API', async () => {
    const { wrapper } = await mountAt('/accept-invitation', AcceptInvitationView)
    expect(wrapper.get('[data-test="invitation-error"]').text()).toContain('Este enlace de invitación no es válido')
    expect(wrapper.find('form').exists()).toBe(false)
    expect(api.post).not.toHaveBeenCalled()
  })

  it.each([
    [409, 'Invitation has expired.', 'Esta invitación venció'],
    [400, 'Invalid invitation token.', 'Este enlace de invitación no es válido o ya fue usado'],
    [409, 'User has no pending invitation.', 'Esta invitación ya fue aceptada'],
    [409, 'Institution is not active.', 'Tu universidad todavía no puede recibir usuarios'],
    [409, 'Institutional domain is not verified.', 'Tu universidad todavía no puede recibir usuarios'],
  ])('maps a %i "%s" to its state', async (status, message, shown) => {
    vi.mocked(api.post).mockRejectedValue(apiError(status, message))
    const { wrapper } = await mountAt('/accept-invitation?token=abc', AcceptInvitationView)

    await accept(wrapper)

    expect(wrapper.get('[data-test="invitation-error"]').text()).toContain(shown)
    expect(wrapper.find('[data-test="accepted"]').exists()).toBe(false)
    expect(wrapper.find('form').exists()).toBe(false)
  })

  it('keeps the form with a field error for an invalid name', async () => {
    vi.mocked(api.post).mockRejectedValue(apiError(400, 'fullName: size must be between 0 and 120'))
    const { wrapper } = await mountAt('/accept-invitation?token=abc', AcceptInvitationView)

    await accept(wrapper)

    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.text()).toContain('Ingresa tu nombre completo (máximo 120 caracteres).')
  })

  it('lets the user retry after a connection error', async () => {
    vi.mocked(api.post).mockRejectedValueOnce(new Error('Network Error')).mockResolvedValueOnce(ok(acceptedUser))
    const { wrapper } = await mountAt('/accept-invitation?token=abc', AcceptInvitationView)

    await accept(wrapper)
    expect(wrapper.find('form').exists()).toBe(true)
    expect(wrapper.text()).toContain('Network Error')

    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[data-test="accepted"]').text()).toContain('Invitación aceptada')
  })
})
