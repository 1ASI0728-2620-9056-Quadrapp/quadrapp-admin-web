import axios, {
  type AxiosError,
  type InternalAxiosRequestConfig,
} from 'axios'
import { activeSession, clearSession, saveSession } from './session'
import type { ApiErrorResponse, AuthResponse } from './types'

const baseURL =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/+$/, '') ??
  'http://localhost:8080/api/v1'

export const api = axios.create({
  baseURL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15_000,
})

type RetriableRequestConfig = InternalAxiosRequestConfig & { _retry?: boolean }

let refreshInFlight: Promise<AuthResponse> | null = null

api.interceptors.request.use((config) => {
  const token = activeSession.value?.accessToken
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiErrorResponse>) => {
    const request = error.config as RetriableRequestConfig | undefined
    const refreshToken = activeSession.value?.refreshToken
    const isAuthRequest = request?.url?.includes('/iam/auth/')

    if (
      error.response?.status !== 401 ||
      !request ||
      request._retry ||
      isAuthRequest ||
      !refreshToken
    ) {
      if (error.response?.status === 401 && !isAuthRequest) {
        clearSession()
        window.dispatchEvent(new Event('quadrapp:session-expired'))
      }
      return Promise.reject(error)
    }

    request._retry = true
    try {
      refreshInFlight ??= axios
        .post<AuthResponse>(
          `${baseURL}/iam/auth/refresh`,
          { refreshToken },
          { headers: { 'Content-Type': 'application/json' }, timeout: 15_000 },
        )
        .then(({ data }) => {
          saveSession(data)
          return data
        })
        .finally(() => {
          refreshInFlight = null
        })

      const refreshed = await refreshInFlight
      request.headers.Authorization = `Bearer ${refreshed.accessToken}`
      return api.request(request)
    } catch (refreshError) {
      clearSession()
      window.dispatchEvent(new Event('quadrapp:session-expired'))
      return Promise.reject(refreshError)
    }
  },
)

export function errorMessage(error: unknown): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data
    if (typeof data?.detail === 'string') return data.detail
    if (typeof data?.message === 'string') return data.message
    if (typeof data?.title === 'string') return data.title
    if (error.response?.status === 403) {
      return 'Tu rol no tiene permiso para realizar esta acción.'
    }
    if (error.response?.status === 404) {
      return 'No se encontró el recurso solicitado.'
    }
    if (!error.response) {
      return 'No se pudo conectar con el backend. Verifica la URL y que el servicio esté disponible.'
    }
    return `La solicitud falló (HTTP ${error.response.status}).`
  }
  return error instanceof Error ? error.message : 'Ocurrió un error inesperado.'
}
