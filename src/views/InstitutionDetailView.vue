<script setup lang="ts">
import axios from 'axios'
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import {
  dateTimeLabel,
  institutionStatusColor,
  institutionStatusLabel,
  occupancyPct,
  percentLabel,
  roleLabel,
  userStatusLabel,
} from '../formatters'
import type { InstitutionDomain, InstitutionUser, PlatformInstitution } from '../types'

const route = useRoute()
const institution = ref<PlatformInstitution | null>(null)
const users = ref<InstitutionUser[]>([])
const domains = ref<InstitutionDomain[]>([])
const loading = ref(false)
const error = ref('')
const warnings = ref<string[]>([])

const institutionId = computed(() => Number(route.params.institutionId))
const staff = computed(() => users.value.filter((user) => user.role === 'ADMIN' || user.role === 'OPERATOR'))
const drivers = computed(() => users.value.filter((user) => user.role === 'DRIVER').length)
const driversLabel = computed(() =>
  drivers.value === 1 ? '1 conductor registrado' : `${drivers.value} conductores registrados`,
)

async function load(id: number): Promise<void> {
  loading.value = true
  error.value = ''
  warnings.value = []
  institution.value = null
  try {
    const [detail, usersResult, domainsResult] = await Promise.allSettled([
      api.get<PlatformInstitution>(`/platform/institutions/${id}`),
      api.get<InstitutionUser[]>(`/iam/institutions/${id}/users`),
      api.get<InstitutionDomain[]>(`/iam/institutions/${id}/domains`),
    ])
    if (detail.status === 'rejected') {
      const notFound = axios.isAxiosError(detail.reason) && detail.reason.response?.status === 404
      error.value = notFound ? 'No encontramos esta universidad.' : errorMessage(detail.reason)
      return
    }
    institution.value = detail.value.data
    if (usersResult.status === 'fulfilled') users.value = usersResult.value.data
    else warnings.value.push(`Usuarios: ${errorMessage(usersResult.reason)}`)
    if (domainsResult.status === 'fulfilled') domains.value = domainsResult.value.data
    else warnings.value.push(`Dominios: ${errorMessage(domainsResult.reason)}`)
  } finally {
    loading.value = false
  }
}

watch(institutionId, (id) => void load(id), { immediate: true })
</script>

<template>
  <v-btn variant="text" prepend-icon="mdi-arrow-left" class="text-none mb-2 px-0" :to="{ name: 'institutions' }">
    Universidades
  </v-btn>

  <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />
  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>

  <template v-if="institution">
    <PageHeader
      eyebrow="Ficha de universidad"
      :title="institution.name"
      subtitle="Estacionamientos, equipo y salud de los dispositivos de la universidad."
    >
      <template #actions>
        <v-chip variant="tonal" :color="institutionStatusColor(institution.status)">
          {{ institutionStatusLabel(institution.status) }}
        </v-chip>
      </template>
    </PageHeader>

    <v-alert
      v-for="warning in warnings"
      :key="warning"
      type="warning"
      variant="tonal"
      density="compact"
      class="mb-2"
      role="status"
    >
      {{ warning }}
    </v-alert>

    <v-row class="mb-2">
      <v-col cols="12" md="6">
        <v-card class="surface-card stat-card h-100">
          <v-card-text class="pa-5">
            <div class="stat-icon"><v-icon icon="mdi-car-multiple" /></div>
            <div class="stat-value">{{ percentLabel(occupancyPct(institution.occupancy)) }}</div>
            <div class="stat-label">
              Ocupación · {{ institution.occupancy.occupied }} ocupados de {{ institution.occupancy.capacity }}
            </div>
            <div class="text-caption text-medium-emphasis mt-1">
              {{ institution.parkingLots.length }} estacionamientos · {{ institution.occupancy.unknown }} espacios sin estado
            </div>
          </v-card-text>
        </v-card>
      </v-col>
      <v-col cols="12" md="6">
        <v-card class="surface-card stat-card h-100" data-test="devices-summary">
          <v-card-text class="pa-5">
            <div class="d-flex justify-space-between align-start">
              <div class="stat-icon"><v-icon icon="mdi-access-point-network" /></div>
              <v-btn
                data-test="open-devices"
                variant="text"
                size="small"
                class="text-none"
                append-icon="mdi-arrow-right"
                :to="{ name: 'devices', query: { institutionId: String(institution.id) } }"
              >
                Ver en el inventario
              </v-btn>
            </div>
            <div class="stat-value">{{ institution.devices.total }}</div>
            <div class="stat-label">Dispositivos · {{ institution.devices.healthy }} operativos</div>
            <div class="text-caption text-medium-emphasis mt-1">
              {{ institution.devices.unreachable }} sin comunicación · {{ institution.devices.lowBattery }} con batería baja
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" xl="7">
        <v-card class="surface-card h-100" data-test="lots">
          <v-card-text class="pa-5 pa-md-6">
            <div class="section-title mb-4">Estacionamientos</div>
            <v-table v-if="institution.parkingLots.length" density="comfortable">
              <thead>
                <tr>
                  <th class="table-head">Estacionamiento</th>
                  <th class="table-head">Ocupación</th>
                  <th class="table-head">Dispositivos</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="lot in institution.parkingLots" :key="lot.id">
                  <td class="table-cell">
                    <div class="font-weight-medium">{{ lot.name }}</div>
                    <div class="text-caption text-medium-emphasis">{{ lot.active ? 'Activo' : 'Inactivo' }}</div>
                  </td>
                  <td class="table-cell">
                    {{ percentLabel(occupancyPct(lot.occupancy)) }}
                    <span class="text-caption text-medium-emphasis">· {{ lot.occupancy.occupied }}/{{ lot.occupancy.capacity }}</span>
                  </td>
                  <td class="table-cell">
                    {{ lot.devices.total }}
                    <span v-if="lot.devices.withIssues" class="text-caption text-error">· {{ lot.devices.withIssues }} con incidencias</span>
                  </td>
                </tr>
              </tbody>
            </v-table>
            <div v-else class="quiet-alert pa-3">
              La universidad aún no registra estacionamientos. Su administrador los configura desde la aplicación.
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" xl="5">
        <v-card class="surface-card mb-4" data-test="staff">
          <v-card-text class="pa-5 pa-md-6">
            <div class="section-title mb-1">Administradores y operadores</div>
            <div class="section-caption mb-4">{{ driversLabel }}</div>
            <v-list v-if="staff.length" density="compact" class="pa-0">
              <v-list-item
                v-for="user in staff"
                :key="user.id"
                :title="user.fullName || user.email"
                :subtitle="`${user.email} · ${roleLabel(user.role)} · ${userStatusLabel(user.status)}`"
                class="px-0"
              >
                <template #append>
                  <span class="text-caption text-medium-emphasis">{{ dateTimeLabel(user.lastLoginAt) }}</span>
                </template>
              </v-list-item>
            </v-list>
            <div v-else class="quiet-alert pa-3">Aún no hay administradores ni operadores.</div>
          </v-card-text>
        </v-card>

        <v-card class="surface-card" data-test="domains">
          <v-card-text class="pa-5 pa-md-6">
            <div class="section-title mb-4">Dominios de correo</div>
            <div class="d-flex flex-wrap ga-2">
              <v-chip
                v-for="domain in domains"
                :key="domain.id"
                :prepend-icon="domain.verified ? 'mdi-check-decagram' : 'mdi-clock-outline'"
                :color="domain.verified ? 'success' : undefined"
                variant="tonal"
              >
                {{ domain.domain }}
              </v-chip>
              <span v-if="!domains.length" class="text-muted">Sin dominios.</span>
            </div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </template>
</template>
