import { readFileSync } from 'node:fs'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createVuetify } from 'vuetify'
import App from '../src/App.vue'
import router from '../src/router'

describe('exploratory prototype', () => {
  it('says on every screen that it is an exploratory prototype', async () => {
    await router.push('/login')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router, createVuetify()] } })

    expect(wrapper.get('[data-test="prototype-banner"]').text()).toBe(
      'Prototipo funcional exploratorio · no forma parte de la entrega de Quadrapp',
    )
    wrapper.unmount()
  })

  it('asks search engines not to index it', () => {
    const html = readFileSync('index.html', 'utf8')
    const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'))

    expect(html).toContain('<meta name="robots" content="noindex, nofollow" />')
    expect(vercel.headers).toContainEqual({
      source: '/(.*)',
      headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
    })
  })
})
