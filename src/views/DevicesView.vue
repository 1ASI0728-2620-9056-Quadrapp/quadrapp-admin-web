<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import { incidentCategoryLabel } from '../formatters'
import PageHeader from '../components/PageHeader.vue'
import type {
  Device,
  DeviceIncident,
  Level,
  ParkingAccess,
  ParkingLot,
  Space,
  Zone,
} from '../types'
import { activeSession } from '../session'

const isAdmin = computed(() => activeSession.value?.user.role === 'ADMIN')
const lots = ref<ParkingLot[]>([])
const selectedLotId = ref<number | null>(null)
const devices = ref<Device[]>([])
const incidents = ref<DeviceIncident[]>([])
const spaces = ref<Space[]>([])
const accesses = ref<ParkingAccess[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const noticeOpen = ref(false)
const dialogOpen = ref(false)
const dialogKind = ref<'register' | 'assign' | 'incident' | null>(null)
const selectedDeviceId = ref<number | null>(null)
const incidentFilter = ref<'OPEN' | 'RESOLVED' | 'ALL'>('OPEN')

function emptyRegisterForm() {
  return {
    hardwareId: '',
    type: 'SPACE_SENSOR',
    reportIntervalSeconds: 60,
    gatewayId: null as number | null,
    firmwareVersion: '',
  }
}

const registerForm = ref(emptyRegisterForm())
const assignmentForm = ref({ spaceId: null as number | null, accessId: null as number | null })
const incidentForm = ref({
  deviceId: null as number | null,
  category: 'OTHER',
  details: '',
})

const selectedLot = computed(() => lots.value.find((lot) => lot.id === selectedLotId.value) ?? null)
const openIncidents = computed(() => incidents.value.filter((incident) => incident.open).length)
const needsAttention = computed(
  () => devices.value.filter((device) => device.status === 'UNREACHABLE' || device.status === 'LOW_BATTERY').length,
)
const assignmentDevice = computed(
  () => devices.value.find((device) => device.id === selectedDeviceId.value) ?? null,
)
const gatewayOptions = computed(() =>
  devices.value
    .filter((device) => device.type === 'GATEWAY' && device.status !== 'DECOMMISSIONED')
    .map((device) => ({ title: device.hardwareId, value: device.id })),
)
/** Sensors report through a gateway; the backend rejects one registered without it. */
const needsGateway = computed(() => registerForm.value.type !== 'GATEWAY')
const canRegister = computed(
  () => !!registerForm.value.hardwareId.trim() && (!needsGateway.value || !!registerForm.value.gatewayId),
)
const spaceOptions = computed(() =>
  spaces.value.map((space) => ({ title: space.label, value: space.id })),
)
const accessOptions = computed(() =>
  accesses.value.map((access) => ({ title: `${access.name} · ${access.type}`, value: access.id })),
)

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<ParkingLot[]>('/parking-lots')
    lots.value = data
    if (!selectedLotId.value || !data.some((lot) => lot.id === selectedLotId.value)) {
      selectedLotId.value = data[0]?.id ?? null
    }
    if (selectedLotId.value) await loadLot(selectedLotId.value)
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

async function loadLot(lotId: number): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [deviceResult, incidentResult, accessResult, zoneResult] = await Promise.all([
      api.get<Device[]>('/devices', { params: { parkingLotId: lotId } }),
      api.get<DeviceIncident[]>('/device-incidents', {
        params: {
          parkingLotId: lotId,
          ...(incidentFilter.value === 'ALL' ? {} : { status: incidentFilter.value }),
        },
      }),
      api.get<ParkingAccess[]>(`/parking-lots/${lotId}/accesses`),
      api.get<Zone[]>(`/parking-lots/${lotId}/zones`),
    ])
    devices.value = deviceResult.data
    incidents.value = incidentResult.data
    accesses.value = accessResult.data
    const allSpaces: Space[] = []
    await Promise.all(
      zoneResult.data.map(async (zone) => {
        const { data: levels } = await api.get<Level[]>(`/zones/${zone.id}/levels`)
        await Promise.all(
          levels.map(async (level) => {
            const { data } = await api.get<Space[]>(`/levels/${level.id}/spaces`)
            allSpaces.push(...data.filter((space) => space.active))
          }),
        )
      }),
    )
    spaces.value = allSpaces
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function openDialog(kind: NonNullable<typeof dialogKind.value>, device?: Device): void {
  error.value = ''
  dialogKind.value = kind
  dialogOpen.value = true
  selectedDeviceId.value = device?.id ?? null
  if (kind === 'register') registerForm.value = emptyRegisterForm()
  if (kind === 'assign') assignmentForm.value = { spaceId: device?.spaceId ?? null, accessId: device?.accessId ?? null }
  if (kind === 'incident') incidentForm.value = { deviceId: device?.id ?? null, category: 'OTHER', details: '' }
}

async function registerDevice(): Promise<void> {
  if (!selectedLotId.value || !registerForm.value.hardwareId.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post<Device>('/devices', {
      parkingLotId: selectedLotId.value,
      hardwareId: registerForm.value.hardwareId.trim(),
      type: registerForm.value.type,
      reportIntervalSeconds: Number(registerForm.value.reportIntervalSeconds),
      gatewayId: needsGateway.value ? registerForm.value.gatewayId : null,
      directional: registerForm.value.type === 'PASS_SENSOR' ? true : null,
      firmwareVersion: registerForm.value.firmwareVersion.trim() || null,
    })
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Dispositivo registrado.'
    noticeOpen.value = true
    await loadLot(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function assignDevice(): Promise<void> {
  if (!selectedDeviceId.value || !assignmentDevice.value) return
  saving.value = true
  error.value = ''
  try {
    const isSpaceSensor = assignmentDevice.value.type === 'SPACE_SENSOR'
    await api.put(`/devices/${selectedDeviceId.value}/assignment`, {
      spaceId: isSpaceSensor ? assignmentForm.value.spaceId : null,
      accessId: assignmentDevice.value.type === 'PASS_SENSOR' ? assignmentForm.value.accessId : null,
    })
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Asignación actualizada.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadLot(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function reportIncident(): Promise<void> {
  if (!selectedLotId.value || !incidentForm.value.deviceId) return
  saving.value = true
  error.value = ''
  try {
    await api.post('/device-incidents', {
      parkingLotId: selectedLotId.value,
      deviceId: incidentForm.value.deviceId,
      category: incidentForm.value.category,
      details: incidentForm.value.details.trim() || null,
    })
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Incidencia registrada.'
    noticeOpen.value = true
    await loadLot(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function resolveIncident(incident: DeviceIncident): Promise<void> {
  error.value = ''
  try {
    await api.patch(`/device-incidents/${incident.id}`, { status: 'RESOLVED' })
    notice.value = 'Incidencia resuelta.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadLot(selectedLotId.value)
  } catch (requestError) {
    error.value = errorMessage(requestError)
  }
}

async function decommission(device: Device): Promise<void> {
  if (!window.confirm(`¿Dar de baja el dispositivo ${device.hardwareId}?`)) return
  error.value = ''
  try {
    await api.delete(`/devices/${device.id}`)
    notice.value = 'Dispositivo dado de baja.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadLot(selectedLotId.value)
  } catch (requestError) {
    error.value = errorMessage(requestError)
  }
}

function statusColor(status: Device['status']): string {
  if (status === 'OPERATIONAL') return 'success'
  if (status === 'LOW_BATTERY') return 'warning'
  if (status === 'UNREACHABLE') return 'error'
  return 'grey'
}

function statusLabel(status: Device['status']): string {
  return status === 'OPERATIONAL'
    ? 'Operativo'
    : status === 'LOW_BATTERY'
      ? 'Batería baja'
      : status === 'UNREACHABLE'
        ? 'Sin comunicación'
        : 'Dado de baja'
}

function dateTime(value: string | null): string {
  if (!value) return 'Sin lectura'
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

watch(incidentFilter, () => {
  if (selectedLotId.value) void loadLot(selectedLotId.value)
})
// A dialog's error belongs to the dialog: closing it discards the error.
watch(dialogOpen, (open) => {
  if (!open) error.value = ''
})

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Sensado e infraestructura"
    title="Dispositivos e incidencias"
    subtitle="Supervisa la comunicación de sensores y atiende las incidencias del estacionamiento."
  >
    <template #actions>
      <v-select
        v-model="selectedLotId"
        :items="lots"
        item-title="name"
        item-value="id"
        label="Estacionamiento"
        density="compact"
        variant="outlined"
        hide-details
        class="lot-select"
        :loading="loading && !lots.length"
        @update:model-value="(id: number) => loadLot(id)"
      />
      <v-btn v-if="isAdmin" color="primary" prepend-icon="mdi-plus" class="text-none" @click="openDialog('register')">
        Registrar dispositivo
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error && !dialogOpen" type="error" variant="tonal" class="mb-5" role="alert">{{ error }}</v-alert>
  <v-alert v-if="!isAdmin" type="info" variant="tonal" class="mb-5" role="note">
    Tu rol de operador permite monitorear dispositivos e incidencias. Las acciones de registro, asignación, baja y resolución están reservadas al administrador.
  </v-alert>

  <v-row class="mb-4">
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon"><v-icon icon="mdi-access-point-network" /></div>
          <div class="stat-value">{{ devices.filter((d) => d.status !== 'DECOMMISSIONED').length }}</div>
          <div class="stat-label">Dispositivos activos</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon" style="background: #fff0ef; color: #bd5b55"><v-icon icon="mdi-access-point-off" /></div>
          <div class="stat-value">{{ needsAttention }}</div>
          <div class="stat-label">Requieren atención</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon" style="background: #fff4e6; color: #b67a23"><v-icon icon="mdi-alert-outline" /></div>
          <div class="stat-value">{{ openIncidents }}</div>
          <div class="stat-label">Incidencias abiertas</div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-card class="surface-card mb-5">
    <v-card-text class="pa-0">
      <div class="d-flex flex-wrap justify-space-between align-center ga-3 px-5 pt-5 pb-3">
        <div>
          <div class="section-title">Inventario de dispositivos</div>
          <div class="section-caption mt-1">
            {{ selectedLot?.name || 'Selecciona un estacionamiento' }} · {{ devices.length }} registros
          </div>
        </div>
      </div>
      <v-progress-linear v-if="loading" indeterminate color="primary" />
      <v-table v-if="devices.length" class="device-table" density="comfortable">
        <thead>
          <tr>
            <th class="table-head">Dispositivo</th>
            <th class="table-head">Tipo</th>
            <th class="table-head">Estado</th>
            <th class="table-head">Batería</th>
            <th class="table-head">Última lectura</th>
            <th class="table-head">Asignación</th>
            <th class="table-head">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="device in devices" :key="device.id">
            <td class="table-cell">
              <div class="font-weight-bold">{{ device.hardwareId }}</div>
              <div class="text-caption text-medium-emphasis">ID {{ device.id }} · cada {{ device.reportIntervalSeconds }} s</div>
            </td>
            <td class="table-cell">{{ device.type.replaceAll('_', ' ') }}</td>
            <td class="table-cell">
              <v-chip :color="statusColor(device.status)" variant="tonal" size="small">
                {{ statusLabel(device.status) }}
              </v-chip>
            </td>
            <td class="table-cell">
              {{ device.batteryPct == null ? '—' : `${device.batteryPct}%` }}
            </td>
            <td class="table-cell">{{ dateTime(device.lastSeenAt) }}</td>
            <td class="table-cell">
              {{ device.spaceId ? `Espacio #${device.spaceId}` : device.accessId ? `Acceso #${device.accessId}` : 'Sin asignar' }}
            </td>
            <td class="table-cell">
              <div v-if="isAdmin && device.status !== 'DECOMMISSIONED'" class="d-flex align-center">
                <v-btn
                  v-if="device.type !== 'GATEWAY'"
                  icon="mdi-link-variant"
                  size="small"
                  variant="text"
                  aria-label="Asignar dispositivo"
                  @click="openDialog('assign', device)"
                />
                <v-btn
                  v-if="device.type !== 'GATEWAY'"
                  icon="mdi-alert-plus-outline"
                  size="small"
                  variant="text"
                  aria-label="Registrar incidencia"
                  @click="openDialog('incident', device)"
                />
                <v-btn
                  icon="mdi-archive-arrow-down-outline"
                  size="small"
                  variant="text"
                  color="error"
                  aria-label="Dar de baja dispositivo"
                  @click="decommission(device)"
                />
              </div>
              <span v-else class="text-caption text-medium-emphasis">—</span>
            </td>
          </tr>
        </tbody>
      </v-table>
      <div v-else-if="!loading && !error" class="empty-state">
        <div>
          <v-icon icon="mdi-access-point-network-off" size="38" />
          <div class="font-weight-medium">No hay dispositivos para este estacionamiento</div>
          <div class="text-caption mt-1">Registra sensores para ver su estado operativo.</div>
        </div>
      </div>
    </v-card-text>
  </v-card>

  <v-card class="surface-card">
    <v-card-text class="pa-5">
      <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-4">
        <div>
          <div class="section-title">Incidencias</div>
          <div class="section-caption mt-1">Alertas automáticas y reportes del equipo</div>
        </div>
        <div class="d-flex align-center ga-2">
          <v-select
            v-model="incidentFilter"
            :items="[{ title: 'Abiertas', value: 'OPEN' }, { title: 'Resueltas', value: 'RESOLVED' }, { title: 'Todas', value: 'ALL' }]"
            density="compact"
            variant="outlined"
            hide-details
            aria-label="Filtrar incidencias"
            style="min-width: 150px"
          />
          <v-btn v-if="isAdmin" variant="tonal" color="primary" prepend-icon="mdi-alert-plus-outline" class="text-none" :disabled="!devices.length" @click="openDialog('incident')">
            Reportar
          </v-btn>
        </div>
      </div>
      <v-table v-if="incidents.length" density="comfortable">
        <thead>
          <tr><th class="table-head">Dispositivo</th><th class="table-head">Categoría</th><th class="table-head">Fecha</th><th class="table-head">Detalle</th><th class="table-head">Estado</th><th class="table-head">Acción</th></tr>
        </thead>
        <tbody>
          <tr v-for="incident in incidents" :key="incident.id">
            <td class="table-cell font-weight-medium">{{ incident.hardwareId || `#${incident.deviceId ?? '—'}` }}</td>
            <td class="table-cell">{{ incidentCategoryLabel(incident) }}</td>
            <td class="table-cell">{{ dateTime(incident.occurredAt) }}</td>
            <td class="table-cell">{{ incident.details || '—' }}</td>
            <td class="table-cell">
              <v-chip :color="incident.open ? 'error' : 'success'" variant="tonal" size="small">
                {{ incident.open ? 'Abierta' : 'Resuelta' }}
              </v-chip>
            </td>
            <td class="table-cell">
              <v-btn v-if="isAdmin && incident.open" size="small" variant="text" color="primary" class="text-none" @click="resolveIncident(incident)">
                Resolver
              </v-btn>
              <span v-else class="text-caption text-medium-emphasis">—</span>
            </td>
          </tr>
        </tbody>
      </v-table>
      <div v-else-if="!loading && !error" class="empty-state" style="min-height: 120px">
        <div><v-icon icon="mdi-check-circle-outline" size="34" color="success" /><div class="font-weight-medium">No hay incidencias en este filtro</div></div>
      </div>
    </v-card-text>
  </v-card>

  <v-dialog v-model="dialogOpen" max-width="540" persistent>
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6 text-h6 font-weight-bold">
        {{ dialogKind === 'register' ? 'Registrar dispositivo' : dialogKind === 'assign' ? 'Asignar dispositivo' : 'Reportar incidencia' }}
      </v-card-title>
      <v-card-text class="px-6">
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
        <template v-if="dialogKind === 'register'">
          <v-text-field v-model="registerForm.hardwareId" label="Identificador de hardware" variant="outlined" required />
          <v-select
            v-model="registerForm.type"
            :items="[{ title: 'Sensor de espacio', value: 'SPACE_SENSOR' }, { title: 'Sensor de acceso', value: 'PASS_SENSOR' }, { title: 'Gateway', value: 'GATEWAY' }]"
            label="Tipo de dispositivo"
            variant="outlined"
          />
          <v-text-field v-model.number="registerForm.reportIntervalSeconds" label="Intervalo de reporte (segundos)" type="number" variant="outlined" />
          <v-select
            v-if="needsGateway"
            v-model="registerForm.gatewayId"
            :items="gatewayOptions"
            label="Gateway"
            variant="outlined"
            no-data-text="Registra primero un gateway en este estacionamiento"
          />
          <v-text-field v-model="registerForm.firmwareVersion" label="Versión de firmware (opcional)" variant="outlined" />
        </template>
        <template v-else-if="dialogKind === 'assign' && assignmentDevice">
          <div class="quiet-alert pa-3 mb-4">
            {{ assignmentDevice.hardwareId }} · {{ assignmentDevice.type.replaceAll('_', ' ') }}
          </div>
          <v-select
            v-if="assignmentDevice.type === 'SPACE_SENSOR'"
            v-model="assignmentForm.spaceId"
            :items="spaceOptions"
            label="Espacio"
            variant="outlined"
            clearable
            no-data-text="Añade un espacio al layout antes de asignar el sensor"
          />
          <v-select
            v-else-if="assignmentDevice.type === 'PASS_SENSOR'"
            v-model="assignmentForm.accessId"
            :items="accessOptions"
            label="Acceso"
            variant="outlined"
            clearable
            no-data-text="Añade un acceso antes de asignar el sensor"
          />
        </template>
        <template v-else-if="dialogKind === 'incident'">
          <v-select
            v-model="incidentForm.deviceId"
            :items="devices.filter((device) => device.status !== 'DECOMMISSIONED').map((device) => ({ title: device.hardwareId, value: device.id }))"
            label="Dispositivo"
            variant="outlined"
            required
          />
          <v-select
            v-model="incidentForm.category"
            :items="[{ title: 'Sin comunicación', value: 'NO_COMMUNICATION' }, { title: 'Datos incorrectos', value: 'WRONG_DATA' }, { title: 'Batería baja', value: 'LOW_BATTERY' }, { title: 'Otro', value: 'OTHER' }]"
            label="Categoría"
            variant="outlined"
          />
          <v-textarea v-model="incidentForm.details" label="Detalle (opcional)" variant="outlined" rows="3" />
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" class="text-none" :disabled="saving" @click="dialogOpen = false; dialogKind = null">Cancelar</v-btn>
        <v-btn
          color="primary"
          class="text-none"
          :loading="saving"
          :disabled="dialogKind === 'register' ? !canRegister : dialogKind === 'assign' ? !(assignmentForm.spaceId || assignmentForm.accessId) : !incidentForm.deviceId"
          @click="dialogKind === 'register' ? registerDevice() : dialogKind === 'assign' ? assignDevice() : reportIncident()"
        >
          {{ dialogKind === 'register' ? 'Registrar' : dialogKind === 'assign' ? 'Guardar asignación' : 'Crear incidencia' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="noticeOpen" color="success" timeout="3500" role="status">{{ notice }}</v-snackbar>
</template>

<style scoped>
.lot-select {
  width: min(100%, 300px);
}

.device-table {
  overflow-x: auto;
}
</style>
