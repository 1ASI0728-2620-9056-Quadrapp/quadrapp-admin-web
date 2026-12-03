<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import {
  dateTimeLabel,
  deviceStatusColor,
  deviceStatusLabel,
  deviceStatuses,
  deviceTypeLabel,
  deviceTypes,
} from '../formatters'
import type { DevicePage, DeviceStatus, DeviceType, InstitutionDirectoryEntry } from '../types'

interface DeviceFilters {
  institutionId: number | null
  status: DeviceStatus | null
  type: DeviceType | null
  search: string
}

const pageSize = 20
const route = useRoute()
const router = useRouter()
const result = ref<DevicePage | null>(null)
const institutions = ref<InstitutionDirectoryEntry[]>([])
const page = ref(0)
const searchInput = ref('')
const loading = ref(false)
const error = ref('')

const statusOptions = deviceStatuses.map((value) => ({ title: deviceStatusLabel(value), value }))
const typeOptions = deviceTypes.map((value) => ({ title: deviceTypeLabel(value), value }))

function single(value: unknown): string | null {
  const raw = Array.isArray(value) ? value[0] : value
  return typeof raw === 'string' && raw ? raw : null
}

/** The filters live in the URL, so a filtered inventory can be shared or opened from a university. */
const filters = computed<DeviceFilters>(() => {
  const institutionId = Number(single(route.query.institutionId))
  const status = single(route.query.status)
  const type = single(route.query.type)
  return {
    institutionId: Number.isInteger(institutionId) && institutionId > 0 ? institutionId : null,
    status: deviceStatuses.includes(status as DeviceStatus) ? (status as DeviceStatus) : null,
    type: deviceTypes.includes(type as DeviceType) ? (type as DeviceType) : null,
    search: single(route.query.search) ?? '',
  }
})

const totalPages = computed(() => (result.value ? Math.max(1, Math.ceil(result.value.totalItems / pageSize)) : 1))

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  const { institutionId, status, type, search } = filters.value
  const params: Record<string, string | number> = { page: page.value, size: pageSize }
  if (institutionId) params.institutionId = institutionId
  if (status) params.status = status
  if (type) params.type = type
  if (search) params.search = search
  try {
    const { data } = await api.get<DevicePage>('/platform/devices', { params })
    result.value = data
  } catch (loadError) {
    result.value = null
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

async function loadInstitutions(): Promise<void> {
  try {
    const { data } = await api.get<InstitutionDirectoryEntry[]>('/iam/institutions')
    institutions.value = data
  } catch {
    institutions.value = []
  }
}

async function applyFilters(next: Partial<DeviceFilters>): Promise<void> {
  const merged = { ...filters.value, ...next }
  const query: LocationQueryRaw = {}
  if (merged.institutionId) query.institutionId = String(merged.institutionId)
  if (merged.status) query.status = merged.status
  if (merged.type) query.type = merged.type
  if (merged.search.trim()) query.search = merged.search.trim()
  await router.replace({ query })
}

function changePage(value: number): void {
  page.value = value - 1
  void load()
}

watch(
  () => route.query,
  () => {
    page.value = 0
    searchInput.value = filters.value.search
    void load()
  },
)

onMounted(() => {
  searchInput.value = filters.value.search
  void loadInstitutions()
  void load()
})

defineExpose({ applyFilters })
</script>

<template>
  <PageHeader
    eyebrow="Plataforma"
    title="Inventario IoT global"
    subtitle="Sensores y gateways de todas las universidades, con su salud, última comunicación y batería."
  >
    <template #actions>
      <v-btn variant="outlined" prepend-icon="mdi-refresh" class="text-none" :loading="loading" @click="load">
        Actualizar
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>

  <v-row v-if="result" class="mb-2" data-test="counts">
    <v-col cols="6" md="3">
      <v-card class="surface-card stat-card h-100"><v-card-text class="pa-5">
        <div class="stat-value">{{ result.counts.total }}</div>
        <div class="stat-label">Dispositivos con estos filtros</div>
      </v-card-text></v-card>
    </v-col>
    <v-col cols="6" md="3">
      <v-card class="surface-card stat-card h-100"><v-card-text class="pa-5">
        <div class="stat-value">{{ result.counts.healthy }}</div>
        <div class="stat-label">{{ result.counts.healthy }} operativos</div>
      </v-card-text></v-card>
    </v-col>
    <v-col cols="6" md="3">
      <v-card class="surface-card stat-card h-100"><v-card-text class="pa-5">
        <div class="stat-value text-error">{{ result.counts.unreachable }}</div>
        <div class="stat-label">{{ result.counts.unreachable }} sin comunicación</div>
      </v-card-text></v-card>
    </v-col>
    <v-col cols="6" md="3">
      <v-card class="surface-card stat-card h-100"><v-card-text class="pa-5">
        <div class="stat-value text-warning">{{ result.counts.lowBattery }}</div>
        <div class="stat-label">{{ result.counts.lowBattery }} con batería baja</div>
      </v-card-text></v-card>
    </v-col>
  </v-row>

  <v-card class="surface-card">
    <v-card-text class="pa-5 pa-md-6">
      <div class="d-flex flex-wrap ga-3 mb-4">
        <v-select
          :model-value="filters.institutionId"
          :items="institutions"
          item-title="name"
          item-value="id"
          label="Universidad"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 280px"
          @update:model-value="applyFilters({ institutionId: $event ?? null })"
        />
        <v-select
          :model-value="filters.status"
          :items="statusOptions"
          label="Salud"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 200px"
          @update:model-value="applyFilters({ status: $event ?? null })"
        />
        <v-select
          :model-value="filters.type"
          :items="typeOptions"
          label="Tipo"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 200px"
          @update:model-value="applyFilters({ type: $event ?? null })"
        />
        <v-text-field
          v-model="searchInput"
          label="Busca por identificador"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 260px"
          @keydown.enter="applyFilters({ search: searchInput })"
          @click:clear="applyFilters({ search: '' })"
        />
      </div>
      <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-2" />

      <v-table v-if="result?.items.length" data-test="devices" density="comfortable">
        <thead>
          <tr>
            <th class="table-head">Dispositivo</th>
            <th class="table-head">Salud</th>
            <th class="table-head">Universidad y estacionamiento</th>
            <th class="table-head">Ubicación</th>
            <th class="table-head">Batería</th>
            <th class="table-head">Última comunicación</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="device in result.items" :key="device.id">
            <td class="table-cell">
              <div class="font-weight-medium">{{ device.hardwareId }}</div>
              <div class="text-caption text-medium-emphasis">
                {{ deviceTypeLabel(device.type) }}{{ device.firmwareVersion ? ` · v${device.firmwareVersion}` : '' }}
              </div>
            </td>
            <td class="table-cell">
              <v-chip size="small" variant="tonal" :color="deviceStatusColor(device.status)">
                {{ deviceStatusLabel(device.status) }}
              </v-chip>
            </td>
            <td class="table-cell">
              <div>{{ device.institutionName }}</div>
              <div class="text-caption text-medium-emphasis">{{ device.parkingLotName }}</div>
            </td>
            <td class="table-cell">
              {{ device.spaceLabel ? `Espacio ${device.spaceLabel}` : device.accessName ? `Acceso ${device.accessName}` : '—' }}
            </td>
            <td class="table-cell">{{ device.batteryPct == null ? '—' : `${device.batteryPct}%` }}</td>
            <td class="table-cell">{{ dateTimeLabel(device.lastSeenAt) }}</td>
          </tr>
        </tbody>
      </v-table>
      <div v-else-if="result && !loading" class="empty-state">
        <div>
          <v-icon icon="mdi-access-point-network-off" size="38" />
          <div class="font-weight-medium">No hay dispositivos con estos filtros</div>
          <div class="text-caption mt-1">Cambia o limpia los filtros para ver más resultados.</div>
        </div>
      </div>

      <div v-if="result && totalPages > 1" class="d-flex justify-end mt-4">
        <v-pagination
          :model-value="page + 1"
          :length="totalPages"
          density="comfortable"
          total-visible="6"
          @update:model-value="changePage"
        />
      </div>
    </v-card-text>
  </v-card>
</template>
