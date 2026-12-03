import axios from 'axios'
import { errorMessage } from './api'
import type { ApiErrorResponse } from './types'

export type OnboardingField = 'name' | 'domains' | 'adminEmail'

export interface OnboardingError {
  /** The field the error belongs to, or null for a general error. */
  field: OnboardingField | null
  message: string
}

/** Backend messages (IAM error body `message`) translated per field. */
const knownMessages: Record<string, OnboardingError> = {
  'Institution name is already registered.': { field: 'name', message: 'Ya existe una universidad con este nombre.' },
  'Institution name is required.': { field: 'name', message: 'Ingresa el nombre de la universidad.' },
  'Institution name cannot exceed 150 characters.': {
    field: 'name',
    message: 'Ingresa el nombre de la universidad (máximo 150 caracteres).',
  },
  'At least one email domain is required.': { field: 'domains', message: 'Agrega al menos un dominio de correo.' },
  'Institution domain is required.': { field: 'domains', message: 'Uno de los dominios está vacío.' },
  'Invalid institution domain.': { field: 'domains', message: 'Uno de los dominios no es válido.' },
  'Institution domain is already registered.': { field: 'domains', message: 'Uno de los dominios ya está registrado.' },
  'Institution domain is already verified by another institution.': {
    field: 'domains',
    message: 'Uno de los dominios ya pertenece a otra universidad.',
  },
  'Email is required.': { field: 'adminEmail', message: 'Ingresa el correo del primer administrador.' },
  'Invalid email address.': { field: 'adminEmail', message: 'Ingresa un correo válido.' },
  'Email is already registered.': { field: 'adminEmail', message: 'Este correo ya está registrado en Quadrapp.' },
  'Email domain is not registered.': {
    field: 'adminEmail',
    message: 'El correo debe pertenecer a uno de los dominios de la universidad.',
  },
  'Email domain is not verified for this institution.': {
    field: 'adminEmail',
    message: 'El correo debe pertenecer a uno de los dominios de la universidad.',
  },
}

/** Bean validation answers "<field>: <reason>" (for example "domains[0]: must not be blank"). */
const validationMessages: Record<OnboardingField, string> = {
  name: 'Ingresa el nombre de la universidad (máximo 150 caracteres).',
  domains: 'Uno de los dominios no es válido.',
  adminEmail: 'Ingresa un correo válido.',
}

export function mapOnboardingError(error: unknown): OnboardingError {
  if (!axios.isAxiosError<ApiErrorResponse>(error) || !error.response) {
    return { field: null, message: errorMessage(error) }
  }
  const { status } = error.response
  const message = error.response.data?.message ?? ''

  if (status === 403) {
    return { field: null, message: 'Solo un administrador de plataforma puede dar de alta universidades.' }
  }
  if (status === 400 || status === 409 || status === 422) {
    const known = knownMessages[message]
    if (known) return known
    const field = /^(name|domains|adminEmail)\b/.exec(message)?.[1] as OnboardingField | undefined
    if (field) return { field, message: validationMessages[field] }
    if (status === 409) {
      return { field: null, message: 'El nombre, un dominio o el correo ya están registrados. Revisa los datos.' }
    }
  }
  return { field: null, message: errorMessage(error) }
}
