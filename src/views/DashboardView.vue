<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import { greeting, incidentCategoryLabel } from '../formatters'
import PageHeader from '../components/PageHeader.vue'
import type { Device, DeviceIncident, Occupancy, ParkingLot } from '../types'

interface LotSummary {
  lot: ParkingLot
  occupancy: Occupancy | null
  devices: Device[]
}

const loading = ref(false)
const loaded = ref(false)
const incidentsLoaded = ref(false)
const error = ref('')
const warnings = ref<string[]>([])
const summaries = ref<LotSummary[]>([])
const incidents = ref<DeviceIncident[]>([])
const updatedAt = ref<Date | null>(null)

const totalCapacity = computed(() =>
  summaries.value.reduce((sum, item) => sum + (item.occupancy?.totalSpaces ?? 0), 0),
)
const totalFree = computed(() =>
  summaries.value.reduce((sum, item) => sum + (item.occupancy?.freeCount ?? 0), 0),
)
const totalOccupied = computed(() =>
  summaries.value.reduce((sum, item) => sum + (item.occupancy?.occupiedCount ?? 0), 0),
)
const totalUnknown = computed(() =>
  summaries.value.reduce((sum, item) => sum + (item.occupancy?.unknownCount ?? 0), 0),
)
const occupiedPct = computed(() => {
  const known = totalFree.value + totalOccupied.value
  return known ? Math.round((totalOccupied.value / known) * 100) : 0
})
const deviceCount = computed(() =>
  summaries.value.reduce((sum, item) => sum + item.devices.length, 0),
)
const unavailableDevices = computed(() =>
  summaries.value.reduce(
    (sum, item) =>
      sum +
      item.devices.filter(
        (device) =>
          device.status === 'UNREACHABLE' ||
          device.status === 'LOW_BATTERY' ||
          device.status === 'DECOMMISSIONED',
      ).length,
    0,
  ),
)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  warnings.value = []
  try {
    const { data: lots } = await api.get<ParkingLot[]>('/parking-lots')
    loaded.value = true
    const results = await Promise.all(
      lots.map(async (lot) => {
        const [occupancyResult, devicesResult] = await Promise.allSettled([
          api.get<Occupancy>(`/parking-lots/${lot.id}/occupancy`),
          api.get<Device[]>('/devices', { params: { parkingLotId: lot.id } }),
        ])
        if (occupancyResult.status === 'rejected') {
          warnings.value.push(
            `${lot.name}: no se pudo cargar la ocupación (${errorMessage(occupancyResult.reason)}).`,
          )
        }
        if (devicesResult.status === 'rejected') {
          warnings.value.push(
            `${lot.name}: no se pudo cargar el inventario de dispositivos (${errorMessage(devicesResult.reason)}).`,
          )
        }
        return {
          lot,
          occupancy: occupancyResult.status === 'fulfilled' ? occupancyResult.value.data : null,
          devices: devicesResult.status === 'fulfilled' ? devicesResult.value.data : [],
        }
      }),
    )
    summaries.value = results

    try {
      const { data } = await api.get<DeviceIncident[]>('/device-incidents', {
        params: { status: 'OPEN' },
      })
      incidents.value = data
      incidentsLoaded.value = true
    } catch (incidentError) {
      warnings.value.push(`No se pudieron cargar las incidencias: ${errorMessage(incidentError)}.`)
    }
    updatedAt.value = new Date()
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function formatTime(value: string | null | undefined): string {
  if (!value) return 'Sin registro'
  return new Intl.DateTimeFormat('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Vista general"
    :title="`${greeting()}, equipo`"
    subtitle="Estado actual de la operación en tus estacionamientos."
  >
    <template #actions>
      <div v-if="updatedAt" class="align-self-center mr-2 text-caption text-medium-emphasis">
        Actualizado {{ formatTime(updatedAt.toISOString()) }}
      </div>
      <v-btn
        variant="outlined"
        color="primary"
        prepend-icon="mdi-refresh"
        class="text-none"
        :loading="loading"
        @click="load"
      >
        Actualizar
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-5" role="alert">
    No se pudo cargar el resumen: {{ error }}
  </v-alert>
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

  <v-row class="mb-5">
    <v-col cols="12" sm="6" xl="3">
      <v-card class="surface-card stat-card" :loading="loading">
        <v-card-text class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div class="stat-icon"><v-icon icon="mdi-parking" /></div>
            <v-chip size="small" color="primary" variant="tonal">
              {{ summaries.length }} {{ summaries.length === 1 ? 'sede' : 'sedes' }}
            </v-chip>
          </div>
          <div class="stat-value">{{ error ? '—' : totalCapacity }}</div>
          <div class="stat-label">Espacios registrados</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="6" xl="3">
      <v-card class="surface-card stat-card" :loading="loading">
        <v-card-text class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div class="stat-icon" style="background: #fff4e6; color: #b67a23">
              <v-icon icon="mdi-chart-donut" />
            </div>
            <v-chip size="small" color="warning" variant="tonal">Ocupación</v-chip>
          </div>
          <div class="stat-value">{{ error ? '—' : `${occupiedPct}%` }}</div>
          <div class="stat-label">{{ error ? 'Datos no disponibles' : `${totalOccupied} ocupados · ${totalFree} libres conocidos` }}</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="6" xl="3">
      <v-card class="surface-card stat-card" :loading="loading">
        <v-card-text class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div class="stat-icon" style="background: #eef2fa; color: #5c6eaa">
              <v-icon icon="mdi-access-point-network" />
            </div>
            <v-chip size="small" color="info" variant="tonal">{{ error ? '—' : unavailableDevices }} requieren atención</v-chip>
          </div>
          <div class="stat-value">{{ error ? '—' : deviceCount }}</div>
          <div class="stat-label">Dispositivos registrados</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="6" xl="3">
      <v-card class="surface-card stat-card" :loading="loading">
        <v-card-text class="pa-5">
          <div class="d-flex align-center justify-space-between">
            <div class="stat-icon" style="background: #fff0ef; color: #bd5b55">
              <v-icon icon="mdi-alert-circle-outline" />
            </div>
            <v-chip size="small" color="error" variant="tonal">Abiertas</v-chip>
          </div>
          <div class="stat-value">{{ incidentsLoaded ? incidents.length : '—' }}</div>
          <div class="stat-label">Incidencias por resolver</div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-row>
    <v-col cols="12" lg="8">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-5">
            <div>
              <div class="section-title">Ocupación por estacionamiento</div>
              <div class="section-caption mt-1">Estados conocidos de los espacios en este momento</div>
            </div>
            <div class="d-flex ga-4 text-caption text-medium-emphasis">
              <span><span class="legend-dot legend-occupied" /> Ocupado</span>
              <span><span class="legend-dot legend-free" /> Libre</span>
              <span><span class="legend-dot legend-unknown" /> Sin dato</span>
            </div>
          </div>

          <div v-if="loaded && !loading && !error && !summaries.length" class="empty-state">
            <div>
              <v-icon icon="mdi-parking" size="38" />
              <div class="font-weight-medium">Aún no hay estacionamientos registrados</div>
              <div class="text-caption mt-1">Solicita a un administrador que configure la primera sede.</div>
            </div>
          </div>
          <div v-else-if="summaries.length" class="lot-bars">
            <div v-for="item in summaries" :key="item.lot.id" class="lot-bar-row">
              <div class="d-flex justify-space-between mb-2">
                <span class="text-body-2 font-weight-medium">{{ item.lot.name }}</span>
                <span class="text-caption text-medium-emphasis">
                  {{ item.occupancy?.occupiedCount ?? '—' }} ocupados · {{ item.occupancy?.freeCount ?? '—' }} libres
                </span>
              </div>
              <div class="occupancy-track" role="img" :aria-label="`${item.lot.name}: ${item.occupancy?.occupiedCount ?? 0} ocupados, ${item.occupancy?.freeCount ?? 0} libres y ${item.occupancy?.unknownCount ?? 0} desconocidos`">
                <span
                  class="occupancy-segment occupied"
                  :style="{ width: `${item.occupancy?.totalSpaces ? (item.occupancy.occupiedCount / item.occupancy.totalSpaces) * 100 : 0}%` }"
                />
                <span
                  class="occupancy-segment free"
                  :style="{ width: `${item.occupancy?.totalSpaces ? (item.occupancy.freeCount / item.occupancy.totalSpaces) * 100 : 0}%` }"
                />
                <span
                  class="occupancy-segment unknown"
                  :style="{ width: `${item.occupancy?.totalSpaces ? (item.occupancy.unknownCount / item.occupancy.totalSpaces) * 100 : 0}%` }"
                />
              </div>
              <div class="d-flex justify-space-between mt-1 text-caption text-medium-emphasis">
                <span>{{ item.occupancy?.totalSpaces ?? 0 }} espacios</span>
                <span>Actualizado {{ formatTime(item.occupancy?.takenAt) }}</span>
              </div>
            </div>
          </div>
          <v-progress-linear v-if="loading && !summaries.length" indeterminate color="primary" class="mt-4" />
        </v-card-text>
      </v-card>
    </v-col>

    <v-col cols="12" lg="4">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex align-center justify-space-between mb-4">
            <div>
              <div class="section-title">Incidencias abiertas</div>
              <div class="section-caption mt-1">Dispositivos que necesitan revisión</div>
            </div>
            <v-avatar color="red-lighten-5" size="38">
              <v-icon icon="mdi-alert-outline" color="error" />
            </v-avatar>
          </div>
          <v-list v-if="incidents.length" class="pa-0">
            <v-list-item v-for="incident in incidents.slice(0, 5)" :key="incident.id" class="px-0">
              <template #prepend>
                <v-avatar color="orange-lighten-5" size="36">
                  <v-icon icon="mdi-alert-circle-outline" color="warning" size="19" />
                </v-avatar>
              </template>
              <v-list-item-title class="text-body-2 font-weight-medium">
                {{ incident.hardwareId || `Dispositivo #${incident.deviceId ?? '—'}` }}
              </v-list-item-title>
              <v-list-item-subtitle>{{ incidentCategoryLabel(incident) }}</v-list-item-subtitle>
              <template #append>
                <span class="text-caption text-medium-emphasis">{{ formatTime(incident.occurredAt) }}</span>
              </template>
            </v-list-item>
          </v-list>
          <div v-else-if="incidentsLoaded && !loading && !incidents.length" class="empty-state" style="min-height: 132px">
            <div>
              <v-icon icon="mdi-check-circle-outline" size="34" color="success" />
              <div class="font-weight-medium">Sin incidencias abiertas</div>
              <div class="text-caption mt-1">El inventario no reporta alertas pendientes.</div>
            </div>
          </div>
          <v-progress-linear v-else-if="loading" indeterminate color="primary" class="mt-4" />
          <v-divider class="my-4 soft-divider" />
          <div class="d-flex justify-space-between align-center">
            <div>
              <div class="text-caption text-medium-emphasis">Espacios sin lectura actual</div>
              <div class="text-h6 font-weight-bold">{{ error ? '—' : totalUnknown }}</div>
            </div>
            <v-chip color="warning" variant="tonal" size="small">
              {{ error ? '—' : `${totalCapacity ? Math.round((totalUnknown / totalCapacity) * 100) : 0}% de capacidad` }}
            </v-chip>
          </div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.legend-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  margin-right: 4px;
  border-radius: 50%;
}

.legend-occupied,
.occupied {
  background: #e48c58;
}

.legend-free,
.free {
  background: #55b69b;
}

.legend-unknown,
.unknown {
  background: #d7e1e0;
}

.lot-bars {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

.occupancy-track {
  display: flex;
  width: 100%;
  height: 12px;
  overflow: hidden;
  border-radius: 20px;
  background: #edf2f1;
}

.occupancy-segment {
  height: 100%;
  transition: width 0.3s ease;
}
</style>
