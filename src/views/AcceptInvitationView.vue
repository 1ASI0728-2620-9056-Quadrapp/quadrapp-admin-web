<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { mapInvitationError, type InvitationState } from '../invitationErrors'
import type { InvitationAcceptanceRequest, User } from '../types'

/** The invitation email links to `<INVITATION_URL_BASE>?token=<url-encoded token>`. */
const route = useRoute()
const token = computed(() => {
  const value = Array.isArray(route.query.token) ? route.query.token[0] : route.query.token
  return typeof value === 'string' ? value.trim() : ''
})

const fullName = ref('')
const nameError = ref('')
const generalError = ref('')
const submitting = ref(false)
const accepted = ref<User | null>(null)
const failure = ref<InvitationState | null>(token.value ? null : 'invalid')
const downloadUrl = import.meta.env.VITE_APP_DOWNLOAD_URL as string | undefined

const failureCopy: Record<InvitationState, { title: string; body: string }> = {
  invalid: {
    title: 'Este enlace de invitación no es válido o ya fue usado.',
    body: 'Si ya aceptaste la invitación, inicia sesión en la aplicación con tu correo. Si no, pide al administrador de tu universidad que te invite de nuevo.',
  },
  expired: {
    title: 'Esta invitación venció.',
    body: 'Pide al administrador de tu universidad que te envíe una nueva invitación.',
  },
  used: {
    title: 'Esta invitación ya fue aceptada.',
    body: 'Inicia sesión en la aplicación Quadrapp con tu correo institucional.',
  },
  unavailable: {
    title: 'Tu universidad todavía no puede recibir usuarios.',
    body: 'Su registro o su dominio de correo aún no están habilitados. Inténtalo más tarde o escribe al administrador de tu universidad.',
  },
}

async function submit(): Promise<void> {
  nameError.value = ''
  generalError.value = ''
  const name = fullName.value.trim()
  if (!name) {
    nameError.value = 'Ingresa tu nombre completo.'
    return
  }
  if (name.length > 120) {
    nameError.value = 'Ingresa tu nombre completo (máximo 120 caracteres).'
    return
  }
  const request: InvitationAcceptanceRequest = { invitationToken: token.value, fullName: name }
  submitting.value = true
  try {
    const { data } = await api.post<User>('/iam/invitation-acceptances', request)
    accepted.value = data
  } catch (error) {
    const mapped = mapInvitationError(error)
    if (mapped.kind === 'state') failure.value = mapped.state
    else if (mapped.kind === 'field') nameError.value = mapped.message
    else generalError.value = mapped.message
  } finally {
    submitting.value = false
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
        <div class="text-h5 font-weight-bold text-white" style="letter-spacing: -.05em">quadrapp</div>
      </div>
      <div style="position: relative; z-index: 1; max-width: 500px">
        <div class="eyebrow mb-4" style="color: #83c9b8">Invitación</div>
        <h1 class="text-h3 font-weight-bold mb-4" style="line-height: 1.12; letter-spacing: -.05em">
          Únete al equipo de tu universidad.
        </h1>
        <p class="text-body-1" style="color: #a9c1c1; max-width: 440px; line-height: 1.7">
          Acepta la invitación para administrar u operar los estacionamientos de tu campus con Quadrapp.
        </p>
      </div>
      <div class="text-caption" style="position: relative; z-index: 1; color: #769397">Quadrapp · Integra Labs</div>
    </section>

    <section class="login-form-panel">
      <div class="login-form">
        <div v-if="accepted" data-test="accepted" role="status">
          <div class="stat-icon mb-4"><v-icon icon="mdi-check-circle-outline" /></div>
          <h2 class="login-title mb-2">Invitación aceptada</h2>
          <p class="text-muted mb-6">
            Hola, {{ accepted.fullName }}. Tu cuenta {{ accepted.email }} ya está activa.
          </p>
          <div class="quiet-alert pa-4 mb-6">
            <div class="font-weight-bold mb-1">Siguiente paso</div>
            Descarga la aplicación Quadrapp e inicia sesión con tu correo {{ accepted.email }}. Te enviaremos un
            código de acceso de un solo uso.
          </div>
          <v-btn
            v-if="downloadUrl"
            :href="downloadUrl"
            color="primary"
            size="large"
            block
            class="text-none font-weight-bold"
            prepend-icon="mdi-download"
          >
            Descargar la aplicación
          </v-btn>
        </div>

        <div v-else-if="failure" data-test="invitation-error" role="alert">
          <div class="stat-icon mb-4" style="background: #fdeeee; color: #c54f51">
            <v-icon icon="mdi-email-alert-outline" />
          </div>
          <h2 class="login-title mb-2">{{ failureCopy[failure].title }}</h2>
          <p class="text-muted">{{ failureCopy[failure].body }}</p>
        </div>

        <v-form v-else @submit.prevent="submit">
          <div class="eyebrow mb-3">Aceptar invitación</div>
          <h2 class="login-title mb-2">Completa tu registro</h2>
          <p class="text-muted mb-8">Ingresa tu nombre completo tal como quieres que lo vea tu equipo.</p>

          <v-text-field
            v-model="fullName"
            data-test="full-name"
            label="Nombre completo"
            placeholder="Rosa Díaz Quispe"
            autocomplete="name"
            variant="outlined"
            prepend-inner-icon="mdi-account-outline"
            counter="120"
            :error-messages="nameError"
            :disabled="submitting"
          />
          <v-alert v-if="generalError" type="error" variant="tonal" class="mb-4" role="alert">
            {{ generalError }}
          </v-alert>
          <v-btn
            type="submit"
            color="primary"
            size="large"
            block
            class="mt-2 text-none font-weight-bold"
            :loading="submitting"
          >
            Aceptar invitación
          </v-btn>
        </v-form>
      </div>
    </section>
  </div>
</template>
