import { ref } from 'vue'
import type { AuthResponse, User, UserRole } from './types'

export interface ActiveSession {
  user: User
  accessToken: string
  refreshToken: string
  expiresAt: string
}

const storageKey = 'quadrapp.admin.session'

function isUserRole(value: unknown): value is UserRole {
  return value === 'ADMIN' || value === 'OPERATOR' || value === 'DRIVER' || value === 'PLATFORM_ADMIN'
}

function isUser(value: unknown): value is User {
  if (typeof value !== 'object' || value === null || !('role' in value)) return false
  return (
    'id' in value &&
    typeof value.id === 'number' &&
    'institutionId' in value &&
    (typeof value.institutionId === 'number' || value.institutionId === null) &&
    'email' in value &&
    typeof value.email === 'string' &&
    'fullName' in value &&
    typeof value.fullName === 'string' &&
    isUserRole(value.role) &&
    'status' in value &&
    typeof value.status === 'string'
  )
}

function isActiveSession(value: unknown): value is ActiveSession {
  if (typeof value !== 'object' || value === null) return false
  return (
    'accessToken' in value &&
    typeof value.accessToken === 'string' &&
    'refreshToken' in value &&
    typeof value.refreshToken === 'string' &&
    'expiresAt' in value &&
    typeof value.expiresAt === 'string' &&
    'user' in value &&
    isUser(value.user)
  )
}

function readStoredSession(): ActiveSession | null {
  const raw = sessionStorage.getItem(storageKey)
  if (!raw) return null

  try {
    const parsed: unknown = JSON.parse(raw)
    if (isActiveSession(parsed)) return parsed
  } catch (error) {
    console.warn('No se pudo restaurar la sesión guardada.', error)
  }

  sessionStorage.removeItem(storageKey)
  return null
}

export const activeSession = ref<ActiveSession | null>(readStoredSession())

export function saveSession(response: AuthResponse): void {
  const next: ActiveSession = {
    user: response.user,
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
    expiresAt: response.expiresAt,
  }
  activeSession.value = next
  sessionStorage.setItem(storageKey, JSON.stringify(next))
}

export function clearSession(): void {
  activeSession.value = null
  sessionStorage.removeItem(storageKey)
}

