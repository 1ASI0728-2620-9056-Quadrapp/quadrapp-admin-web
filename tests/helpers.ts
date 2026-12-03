import { AxiosError, AxiosHeaders, type AxiosResponse } from 'axios'
import { mount, flushPromises } from '@vue/test-utils'
import type { Component } from 'vue'
import { createMemoryHistory, type Router } from 'vue-router'
import { createAppRouter } from '../src/router'
import { createAppVuetify } from '../src/plugins/vuetify'
import { saveSession, clearSession } from '../src/session'
import type { UserRole } from '../src/types'

export function apiError(status: number, message?: string): AxiosError {
  const response = {
    status,
    statusText: '',
    headers: {},
    config: { headers: new AxiosHeaders() },
    data: message ? { status, message } : {},
  } as AxiosResponse
  return new AxiosError(message ?? 'Request failed', 'ERR_BAD_REQUEST', undefined, undefined, response)
}

export function ok<T>(data: T): { data: T } {
  return { data }
}

export function signInAs(role: UserRole): void {
  saveSession({
    user: { id: 1, institutionId: role === 'PLATFORM_ADMIN' ? null : 3, email: 'ana@quadrapp.io', fullName: 'Ana Torres', role, status: 'ACTIVE' },
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
    expiresAt: '2026-12-03T12:00:00Z',
  })
}

export function signOutLocally(): void {
  clearSession()
}

/** Mounts a component inside the real router, at the given path, with Vuetify installed. */
export async function mountAt(
  path: string,
  component: Component,
): Promise<{ wrapper: ReturnType<typeof mount>; router: Router }> {
  const router = createAppRouter(createMemoryHistory())
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [router, createAppVuetify()] },
    attachTo: document.body,
  })
  await flushPromises()
  return { wrapper, router }
}
