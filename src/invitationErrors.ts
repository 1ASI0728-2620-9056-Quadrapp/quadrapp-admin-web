import axios from 'axios'
import { errorMessage } from './api'
import type { ApiErrorResponse } from './types'

export type InvitationState = 'invalid' | 'expired' | 'used' | 'unavailable'

export type InvitationError =
  | { kind: 'state'; state: InvitationState }
  | { kind: 'field'; message: string }
  | { kind: 'general'; message: string }

/** Backend messages of POST /iam/invitation-acceptances (IAM error body `message`). */
const states: Record<string, InvitationState> = {
  'Invalid invitation token.': 'invalid',
  'Invitation token is required.': 'invalid',
  'Invitation has expired.': 'expired',
  'User has no pending invitation.': 'used',
  'Institution is not active.': 'unavailable',
  'Institutional domain was not found.': 'unavailable',
  'Institutional domain is not verified.': 'unavailable',
}

export function mapInvitationError(error: unknown): InvitationError {
  if (axios.isAxiosError<ApiErrorResponse>(error) && error.response) {
    const message = error.response.data?.message ?? ''
    const state = states[message]
    if (state) return { kind: 'state', state }
    if (error.response.status === 400 && (/^fullName\b/.test(message) || message.startsWith('Full name'))) {
      return { kind: 'field', message: 'Ingresa tu nombre completo (máximo 120 caracteres).' }
    }
  }
  return { kind: 'general', message: errorMessage(error) }
}
