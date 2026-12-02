<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, errorMessage } from '../api'
import { saveSession } from '../session'
import type { AuthResponse } from '../types'

const route = useRoute()
const router = useRouter()
const email = ref('')
const otpCode = ref('')
const requested = ref(false)
const loading = ref(false)
const error = ref('')
const notice = ref('')
const emailRules = [
  (value: string) => !!value || 'Ingresa tu correo institucional.',
  (value: string) => /.+@.+\..+/.test(value) || 'Ingresa un correo válido.',
]

async function requestCode(): Promise<void> {
  error.value = ''
  notice.value = ''
  loading.value = true
  try {
    await api.post('/iam/auth/request-otp', { email: email.value.trim() })
    requested.value = true
    notice.value = 'Si el correo está autorizado, recibirás un código de acceso.'
  } catch (requestError) {
    error.value = errorMessage(requestError)
  } finally {
    loading.value = false
  }
}

async function signIn(): Promise<void> {
  error.value = ''
  loading.value = true
  try {
    const { data } = await api.post<AuthResponse>('/iam/auth/sign-in', {
      email: email.value.trim(),
      otpCode: otpCode.value,
    })
    if (!['ADMIN', 'OPERATOR'].includes(data.user.role)) {
      error.value = 'Este portal es exclusivo para administradores y operadores de estacionamiento.'
      return
    }
    saveSession(data)
    await router.replace({ name: 'dashboard' })
  } catch (requestError) {
    error.value = errorMessage(requestError)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">
    <section class="login-brand-panel">
      <div class="d-flex align-center ga-3" style="position: relative; z-index: 1">
        <div class="brand-mark" aria-hidden="true">
          <v-icon icon="mdi-car-connected" size="21" />
        </div>
        <div>
          <div class="text-h5 font-weight-bold text-white" style="letter-spacing: -.05em">quadrapp</div>
          <div class="text-caption" style="color: #9ab5b4">OPERACIONES DE ESTACIONAMIENTO</div>
        </div>
      </div>

      <div style="position: relative; z-index: 1; max-width: 500px">
        <div class="eyebrow mb-4" style="color: #83c9b8">Una mirada clara al campus</div>
        <h1 class="text-h3 font-weight-bold mb-4" style="line-height: 1.12; letter-spacing: -.05em">
          Anticipa la demanda.<br />Opera con confianza.
        </h1>
        <p class="text-body-1" style="color: #a9c1c1; max-width: 440px; line-height: 1.7">
          Disponibilidad en tiempo real, pronósticos e información operativa de tu estacionamiento, en un solo lugar.
        </p>
      </div>

      <div class="text-caption" style="position: relative; z-index: 1; color: #769397">
        Quadrapp · Integra Labs
      </div>
    </section>

    <section class="login-form-panel">
      <v-form class="login-form" @submit.prevent="requested ? signIn() : requestCode()">
        <div class="eyebrow mb-3">Portal institucional</div>
        <h2 class="login-title mb-2">
          {{ requested ? 'Ingresa tu código' : 'Bienvenido de vuelta' }}
        </h2>
        <p class="text-muted mb-8">
          {{ requested
            ? `Escribe el código de 6 dígitos enviado a ${email}.`
            : 'Inicia sesión con el correo autorizado de tu institución.' }}
        </p>

        <v-alert
          v-if="route.query.reason === 'expired'"
          type="warning"
          variant="tonal"
          class="mb-5"
          role="status"
        >
          Tu sesión expiró. Solicita un nuevo código para continuar.
        </v-alert>
        <v-alert
          v-else-if="route.query.reason === 'role'"
          type="error"
          variant="tonal"
          class="mb-5"
          role="alert"
        >
          Esta experiencia requiere el rol ADMIN u OPERATOR de una institución.
        </v-alert>

        <v-text-field
          v-model="email"
          label="Correo institucional"
          placeholder="nombre@universidad.edu"
          type="email"
          autocomplete="email"
          variant="outlined"
          prepend-inner-icon="mdi-email-outline"
          :rules="emailRules"
          :disabled="requested || loading"
          required
        />
        <v-text-field
          v-if="requested"
          v-model="otpCode"
          class="mt-2"
          label="Código de acceso"
          placeholder="000000"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="6"
          variant="outlined"
          prepend-inner-icon="mdi-lock-outline"
          :rules="[
            (value: string) => /^\d{6}$/.test(value) || 'El código debe tener 6 dígitos.',
          ]"
          required
        />

        <v-alert
          v-if="notice"
          type="info"
          variant="tonal"
          class="mb-4"
          role="status"
        >
          {{ notice }}
        </v-alert>
        <v-alert
          v-if="error"
          type="error"
          variant="tonal"
          class="mb-4"
          role="alert"
        >
          {{ error }}
        </v-alert>

        <v-btn
          type="submit"
          color="primary"
          size="large"
          block
          class="mt-2 text-none font-weight-bold"
          :loading="loading"
          :disabled="requested && !/^\d{6}$/.test(otpCode)"
        >
          {{ requested ? 'Ingresar al portal' : 'Enviar código de acceso' }}
          <v-icon end icon="mdi-arrow-right" />
        </v-btn>
        <v-btn
          v-if="requested"
          variant="text"
          block
          class="mt-2 text-none"
          :disabled="loading"
          @click="requested = false; otpCode = ''; error = ''; notice = ''"
        >
          Usar otro correo
        </v-btn>

        <div class="d-flex align-start ga-3 mt-8 pa-4 rounded-lg" style="background: #eff6f4">
          <v-icon icon="mdi-shield-check-outline" color="primary" size="20" />
          <p class="text-caption text-medium-emphasis">
            El acceso se valida con código de un solo uso. Solo los roles autorizados de la institución pueden entrar.
          </p>
        </div>
      </v-form>
    </section>
  </div>
</template>
