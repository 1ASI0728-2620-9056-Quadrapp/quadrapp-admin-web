import { createVuetify } from 'vuetify'
import { aliases, mdi } from 'vuetify/iconsets/mdi'

export function createAppVuetify() {
  return createVuetify({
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
}
