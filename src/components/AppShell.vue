<script setup lang="ts">
import { computed, ref } from 'vue'
import { useDisplay } from 'vuetify'
import { useRoute, useRouter } from 'vue-router'
import { activeSession } from '../session'
import { roleLabel } from '../formatters'
import { signOut as revokeSession } from '../signOut'

const route = useRoute()
const router = useRouter()
const { mobile } = useDisplay()
const drawer = ref(true)
const notice = ref('')
const noticeOpen = ref(false)

const navItems = [
  { title: 'Dashboard general', icon: 'mdi-view-dashboard-outline', to: '/dashboard' },
  { title: 'Universidades', icon: 'mdi-school-outline', to: '/institutions' },
  { title: 'Inventario IoT global', icon: 'mdi-access-point-network', to: '/devices' },
]

const pageTitle = computed(() => String(route.meta.title ?? 'Quadrapp'))
const userInitials = computed(() =>
  (activeSession.value?.user.fullName || 'Q')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0))
    .join('')
    .toUpperCase(),
)

async function signOut(): Promise<void> {
  const warning = await revokeSession()
  if (warning) {
    notice.value = warning
    noticeOpen.value = true
  }
  await router.replace({ name: 'login' })
}
</script>

<template>
  <v-navigation-drawer
    :model-value="mobile ? drawer : true"
    :permanent="!mobile"
    :temporary="mobile"
    width="258"
    class="app-sidebar"
    @update:model-value="drawer = $event"
  >
    <div class="d-flex align-center ga-3 px-5 py-5">
      <div class="brand-mark" aria-hidden="true">
        <v-icon icon="mdi-car-connected" size="21" />
      </div>
      <div>
        <div class="text-white text-h6 font-weight-bold" style="letter-spacing: -0.04em">
          quadrapp
        </div>
        <div class="text-caption" style="color: #88a6a8">CONSOLA DE PLATAFORMA</div>
      </div>
    </div>

    <div class="px-5 pt-4 pb-2 text-caption text-uppercase" style="color: #718e92; letter-spacing: .12em">
      Plataforma
    </div>
    <v-list nav class="pa-0">
      <v-list-item
        v-for="item in navItems"
        :key="item.to"
        :to="item.to"
        :prepend-icon="item.icon"
        :title="item.title"
        class="sidebar-link"
        active-class="router-link-active"
        rounded="lg"
        @click="mobile && (drawer = false)"
      />
    </v-list>

    <template #append>
      <div class="mx-4 mb-4 rounded-lg pa-3" style="background: rgba(255,255,255,.055)">
        <div class="d-flex align-center ga-3">
          <v-avatar color="#23685f" size="36" class="text-caption font-weight-bold">
            {{ userInitials }}
          </v-avatar>
          <div class="overflow-hidden">
            <div class="text-body-2 text-truncate text-white font-weight-medium">
              {{ activeSession?.user.fullName }}
            </div>
            <div class="text-caption" style="color: #91aaad">
              {{ roleLabel(activeSession?.user.role ?? '') }}
            </div>
          </div>
        </div>
        <v-btn
          variant="text"
          size="small"
          prepend-icon="mdi-logout"
          class="mt-3 text-none"
          style="color: #bbcece"
          block
          @click="signOut"
        >
          Cerrar sesión
        </v-btn>
      </div>
    </template>
  </v-navigation-drawer>

  <v-app-bar flat height="76" color="white" class="border-b">
    <v-app-bar-nav-icon
      v-if="mobile"
      aria-label="Abrir navegación"
      @click="drawer = !drawer"
    />
    <v-toolbar-title class="text-body-1 font-weight-bold" style="color: #17333a">
      {{ pageTitle }}
    </v-toolbar-title>
    <v-spacer />
    <div class="d-none d-sm-flex align-center ga-2 mr-5 text-caption text-medium-emphasis">
      <span class="status-pulse" aria-hidden="true" />
      Sesión segura
    </div>
  </v-app-bar>

  <v-main>
    <div class="page-frame">
      <router-view />
    </div>
  </v-main>

  <v-snackbar v-model="noticeOpen" color="error" timeout="6000">
    {{ notice }}
  </v-snackbar>
</template>

<style scoped>
.status-pulse {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #45a989;
  box-shadow: 0 0 0 3px #e2f4ed;
}
</style>
