<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import {
  dateTimeLabel,
  deviceTypeLabel,
  institutionStatusColor,
  institutionStatusLabel,
  occupancyPct,
  percentLabel,
} from '../formatters'
import type { PlatformOverview } from '../types'

const overview = ref<PlatformOverview | null>(null)
const loading = ref(false)
const error = ref('')

const kpis = computed(() => {
  const data = overview.value
  if (!data) return []
  return [
    {
      icon: 'mdi-school-outline',
      value: String(data.institutions),
      label: 'Universidades',
      detail: `${data.activeInstitutions} activas · ${data.onboardingInstitutions} en onboarding`,
    },
    {
      icon: 'mdi-parking',
      value: String(data.parkingLots),
      label: 'Estacionamientos',
      detail: `${data.occupancy.capacity} espacios en total`,
    },
    {
      icon: 'mdi-car-multiple',
      value: percentLabel(occupancyPct(data.occupancy)),
      label: 'Ocupación de la plataforma',
      detail: `${data.occupancy.occupied} ocupados de ${data.occupancy.capacity} · ${data.occupancy.unknown} sin estado`,
    },
    {
      icon: 'mdi-access-point-network-off',
      value: String(data.devices.withIssues),
      label: `Dispositivos con incidencias de ${data.devices.total}`,
      detail: `${data.devices.unreachable} sin comunicación · ${data.devices.lowBattery} con batería baja`,
    },
  ]
})

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<PlatformOverview>('/platform/overview')
    overview.value = data
  } catch (loadError) {
    overview.value = null
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Plataforma"
    title="Dashboard general"
    subtitle="Estado de todas las universidades: ocupación, salud de los dispositivos y onboarding."
  >
    <template #actions>
      <v-btn variant="outlined" prepend-icon="mdi-refresh" class="text-none" :loading="loading" @click="load">
        Actualizar
      </v-btn>
      <v-btn color="primary" prepend-icon="mdi-plus" class="text-none" :to="{ name: 'institutions', query: { new: '1' } }">
        Registrar universidad
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
  <v-progress-linear v-if="loading && !overview" indeterminate color="primary" class="mb-4" />

  <template v-if="overview">
    <v-row class="mb-2" data-test="kpis">
      <v-col v-for="kpi in kpis" :key="kpi.label" cols="12" sm="6" lg="3">
        <v-card class="surface-card stat-card h-100">
          <v-card-text class="pa-5">
            <div class="stat-icon"><v-icon :icon="kpi.icon" /></div>
            <div class="stat-value">{{ kpi.value }}</div>
            <div class="stat-label">{{ kpi.label }}</div>
            <div class="text-caption text-medium-emphasis mt-1">{{ kpi.detail }}</div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>

    <v-row>
      <v-col cols="12" xl="8">
        <v-card class="surface-card h-100" data-test="institution-rows">
          <v-card-text class="pa-5 pa-md-6">
            <div class="section-title mb-1">Universidades</div>
            <div class="section-caption mb-4">Ocupación y dispositivos por universidad</div>
            <v-table v-if="overview.institutionRows.length" density="comfortable">
              <thead>
                <tr>
                  <th class="table-head">Universidad</th>
                  <th class="table-head">Estado</th>
                  <th class="table-head">Ocupación</th>
                  <th class="table-head">Dispositivos</th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="row in overview.institutionRows"
                  :key="row.id"
                  class="clickable-row"
                  @click="$router.push({ name: 'institution', params: { institutionId: row.id } })"
                >
                  <td class="table-cell font-weight-medium">{{ row.name }}</td>
                  <td class="table-cell">
                    <v-chip size="small" variant="tonal" :color="institutionStatusColor(row.status)">
                      {{ institutionStatusLabel(row.status) }}
                    </v-chip>
                  </td>
                  <td class="table-cell">
                    {{ percentLabel(occupancyPct(row.occupancy)) }}
                    <span class="text-caption text-medium-emphasis">· {{ row.occupancy.capacity }} espacios</span>
                  </td>
                  <td class="table-cell">
                    {{ row.devices.total }}
                    <span v-if="row.devices.withIssues" class="text-caption text-error">· {{ row.devices.withIssues }} con incidencias</span>
                  </td>
                </tr>
              </tbody>
            </v-table>
            <div v-else class="empty-state">
              <div>
                <v-icon icon="mdi-school-outline" size="38" />
                <div class="font-weight-medium">Aún no hay universidades</div>
                <div class="text-caption mt-1">Registra la primera con el alta en 3 pasos.</div>
              </div>
            </div>
          </v-card-text>
        </v-card>
      </v-col>

      <v-col cols="12" xl="4">
        <v-card class="surface-card h-100" data-test="alerts">
          <v-card-text class="pa-5 pa-md-6">
            <div class="section-title mb-1">Alertas</div>
            <div class="section-caption mb-4">Dispositivos sin comunicación · gateways primero</div>
            <v-list v-if="overview.alerts.length" density="compact" class="pa-0">
              <v-list-item
                v-for="alert in overview.alerts"
                :key="alert.deviceId"
                prepend-icon="mdi-access-point-off"
                :title="`${alert.hardwareId} · ${deviceTypeLabel(alert.type)}`"
                :subtitle="`${alert.institutionName} · ${alert.parkingLotName} · última señal ${dateTimeLabel(alert.lastSeenAt)}`"
                class="px-0"
              />
            </v-list>
            <div v-else class="quiet-alert pa-3">Todos los dispositivos se están comunicando.</div>
          </v-card-text>
        </v-card>
      </v-col>
    </v-row>
  </template>
</template>
