<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { activeSession } from '../session'
import { roleLabel } from '../formatters'
import { signOut } from '../signOut'

const router = useRouter()
const loading = ref(false)

async function leave(): Promise<void> {
  loading.value = true
  await signOut()
  loading.value = false
  await router.replace({ name: 'login' })
}
</script>

<template>
  <div class="d-flex align-center justify-center pa-6" style="min-height: 100vh">
    <v-card class="surface-card pa-8" max-width="520" role="alert">
      <div class="stat-icon mb-4" style="background: #fdeeee; color: #c54f51">
        <v-icon icon="mdi-shield-lock-outline" />
      </div>
      <h1 class="page-title mb-3">Esta consola es solo para administradores de plataforma</h1>
      <p class="text-muted mb-2">
        Iniciaste sesión como {{ activeSession?.user.email }} con el rol
        <strong>{{ activeSession?.user.role }}</strong> ({{ roleLabel(activeSession?.user.role ?? '') }}).
        La consola web de Quadrapp requiere el rol PLATFORM_ADMIN.
      </p>
      <p class="text-muted mb-6">
        Si administras u operas un estacionamiento de tu universidad, usa la aplicación móvil de Quadrapp.
      </p>
      <v-btn
        data-test="sign-out"
        color="primary"
        class="text-none font-weight-bold"
        prepend-icon="mdi-logout"
        :loading="loading"
        @click="leave"
      >
        Cerrar sesión
      </v-btn>
    </v-card>
  </div>
</template>
