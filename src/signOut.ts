import { api, errorMessage } from './api'
import { activeSession, clearSession } from './session'

/**
 * Revokes the refresh token on the server and always clears the local session.
 * Returns a warning when the server could not revoke it.
 */
export async function signOut(): Promise<string | null> {
  const refreshToken = activeSession.value?.refreshToken
  try {
    if (refreshToken) await api.post('/iam/auth/sign-out', { refreshToken })
    return null
  } catch (error) {
    return `Se cerró la sesión local, pero no se pudo revocar en el servidor: ${errorMessage(error)}`
  } finally {
    clearSession()
  }
}
