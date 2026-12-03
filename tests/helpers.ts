import { flushPromises, mount } from '@vue/test-utils'
import type { Component } from 'vue'
import { createVuetify } from 'vuetify'
import router from '../src/router'
import { saveSession } from '../src/session'
import type { User } from '../src/types'

export function ok<T>(data: T): { data: T } {
  return { data }
}

export function signInAs(role: User['role']): void {
  saveSession({
    user: {
      id: 1,
      institutionId: 3,
      email: 'ana@campus.edu.pe',
      fullName: 'Ana Torres',
      role,
      status: 'ACTIVE',
    } as User,
    accessToken: 'access-token',
    refreshToken: 'refresh-token',
    expiresIn: 900,
    expiresAt: '2026-12-03T12:00:00Z',
  })
}

/** Mounts a view inside the app router, at the given path, with Vuetify installed. */
export async function mountAt(path: string, component: Component) {
  await router.push(path)
  await router.isReady()
  const wrapper = mount(component, {
    global: { plugins: [router, createVuetify()] },
    attachTo: document.body,
  })
  await flushPromises()
  return wrapper
}

/** Sets the v-model of the Vuetify field whose label is [label]. */
export async function setField(
  wrapper: Awaited<ReturnType<typeof mountAt>>,
  label: string,
  value: unknown,
): Promise<void> {
  const field = wrapper
    .findAllComponents({ name: 'VSelect' })
    .concat(wrapper.findAllComponents({ name: 'VTextField' }))
    .find((candidate) => candidate.props('label') === label)
  if (!field) throw new Error(`No field labelled "${label}"`)
  field.vm.$emit('update:modelValue', value)
  await flushPromises()
}

export function buttonNamed(wrapper: Awaited<ReturnType<typeof mountAt>>, text: string) {
  const button = wrapper
    .findAllComponents({ name: 'VBtn' })
    .find((candidate) => candidate.text().trim() === text)
  if (!button) throw new Error(`No button "${text}"`)
  return button
}
