import { createApp } from 'vue'
import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import './style.css'
import App from './App.vue'
import router from './router'

const vuetify = createVuetify({
  theme: {
    defaultTheme: 'quadrappLight',
    themes: {
      quadrappLight: {
        dark: false,
        colors: {
          primary: '#1C8C81',
          secondary: '#031B25',
          background: '#F5F8F8',
          surface: '#FFFFFF',
          success: '#27866D',
          warning: '#C68128',
          error: '#C54F51',
          info: '#377E9A',
        },
      },
    },
  },
  icons: { defaultSet: 'mdi', aliases, sets: { mdi } },
})

const app = createApp(App)
app.use(router)
app.use(vuetify)
app.mount('#app')

window.addEventListener('quadrapp:session-expired', () => {
  if (router.currentRoute.value.name !== 'login') {
    void router.replace({ name: 'login', query: { reason: 'expired' } })
  }
})
