import { createApp } from 'vue'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import './style.css'
import App from './App.vue'
import router from './router'
import { createAppVuetify } from './plugins/vuetify'

const app = createApp(App)
app.use(router)
app.use(createAppVuetify())
app.mount('#app')

window.addEventListener('quadrapp:session-expired', () => {
  if (router.currentRoute.value.name !== 'login') {
    void router.replace({ name: 'login', query: { reason: 'expired' } })
  }
})
