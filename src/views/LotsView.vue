<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import type { Level, ParkingAccess, ParkingLot, Space, Zone } from '../types'

const lots = ref<ParkingLot[]>([])
const selectedLotId = ref<number | null>(null)
const zones = ref<Zone[]>([])
const accesses = ref<ParkingAccess[]>([])
const levelsByZone = ref<Record<number, Level[]>>({})
const spacesByLevel = ref<Record<number, Space[]>>({})
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const noticeOpen = ref(false)
const dialogOpen = ref(false)
const dialogKind = ref<'lot' | 'zone' | 'level' | 'space' | 'access' | null>(null)
const activeTab = ref('layout')
const selectedZoneId = ref<number | null>(null)
const selectedLevelId = ref<number | null>(null)

const lotForm = ref({ name: '', address: '', opensAt: '06:00', closesAt: '23:00' })
const zoneForm = ref({ name: '', description: '' })
const levelForm = ref({ name: '' })
const spaceForm = ref({ label: '', type: 'STANDARD', posX: '', posY: '' })
const accessForm = ref({ name: '', type: 'ENTRY', flowCountingEnabled: true })

const selectedLot = computed(
  () => lots.value.find((lot) => lot.id === selectedLotId.value) ?? null,
)

async function loadLots(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get<ParkingLot[]>('/parking-lots')
    lots.value = data
    if (!selectedLotId.value || !data.some((lot) => lot.id === selectedLotId.value)) {
      selectedLotId.value = data[0]?.id ?? null
    }
    if (selectedLotId.value) await loadDetails(selectedLotId.value)
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

async function loadDetails(lotId: number): Promise<void> {
  error.value = ''
  loading.value = true
  try {
    const [zonesResponse, accessesResponse, statusesResponse] = await Promise.all([
      api.get<Zone[]>(`/parking-lots/${lotId}/zones`),
      api.get<ParkingAccess[]>(`/parking-lots/${lotId}/accesses`),
      // Live status comes from Occupancy; the layout's own status field is not updated.
      api.get<{ spaceId: number; status: Space['status'] }[]>(`/parking-lots/${lotId}/space-statuses`),
    ])
    const liveStatus = new Map(statusesResponse.data.map(({ spaceId, status }) => [spaceId, status]))
    zones.value = zonesResponse.data
    accesses.value = accessesResponse.data
    const nestedLevels: Record<number, Level[]> = {}
    const nestedSpaces: Record<number, Space[]> = {}
    await Promise.all(
      zones.value.map(async (zone) => {
        const { data: levels } = await api.get<Level[]>(`/zones/${zone.id}/levels`)
        nestedLevels[zone.id] = levels
        await Promise.all(
          levels.map(async (level) => {
            const { data: spaces } = await api.get<Space[]>(`/levels/${level.id}/spaces`)
            nestedSpaces[level.id] = spaces.map((space) => ({
              ...space,
              status: liveStatus.get(space.id) ?? 'UNKNOWN',
            }))
          }),
        )
      }),
    )
    levelsByZone.value = nestedLevels
    spacesByLevel.value = nestedSpaces
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function openDialog(kind: NonNullable<typeof dialogKind.value>, parentId?: number): void {
  error.value = ''
  dialogKind.value = kind
  dialogOpen.value = true
  if (kind === 'level') selectedZoneId.value = parentId ?? null
  if (kind === 'space') selectedLevelId.value = parentId ?? null
}

async function saveLot(): Promise<void> {
  if (!lotForm.value.name.trim()) return
  saving.value = true
  error.value = ''
  try {
    const { data } = await api.post<ParkingLot>('/parking-lots', {
      name: lotForm.value.name.trim(),
      address: lotForm.value.address.trim() || null,
      opensAt: lotForm.value.opensAt,
      closesAt: lotForm.value.closesAt,
      saturationThresholdPct: 85,
      lowBatteryThresholdPct: 20,
      staleAfterSeconds: 120,
      flowWindowMinutes: 15,
      accuracyMarginPct: 10,
      occupiedDebounceS: 5,
      freedDebounceS: 5,
      lowAvailabilityPct: 10,
    })
    lotForm.value = { name: '', address: '', opensAt: '06:00', closesAt: '23:00' }
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = `Se creó ${data.name}.`
    noticeOpen.value = true
    await loadLots()
    selectedLotId.value = data.id
    await loadDetails(data.id)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function saveZone(): Promise<void> {
  if (!selectedLotId.value || !zoneForm.value.name.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post(`/parking-lots/${selectedLotId.value}/zones`, {
      name: zoneForm.value.name.trim(),
      description: zoneForm.value.description.trim() || null,
      sortOrder: zones.value.length + 1,
    })
    zoneForm.value = { name: '', description: '' }
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Zona añadida al estacionamiento.'
    noticeOpen.value = true
    await loadDetails(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function saveLevel(): Promise<void> {
  if (!selectedZoneId.value || !levelForm.value.name.trim()) return
  saving.value = true
  error.value = ''
  try {
    const levels = levelsByZone.value[selectedZoneId.value] ?? []
    await api.post(`/zones/${selectedZoneId.value}/levels`, {
      name: levelForm.value.name.trim(),
      sortOrder: levels.length + 1,
    })
    const zoneId = selectedZoneId.value
    levelForm.value = { name: '' }
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Nivel añadido a la zona.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadDetails(selectedLotId.value)
    if (!levelsByZone.value[zoneId]) levelsByZone.value[zoneId] = []
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function saveSpace(): Promise<void> {
  if (!selectedLevelId.value || !spaceForm.value.label.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post(`/levels/${selectedLevelId.value}/spaces`, {
      label: spaceForm.value.label.trim(),
      type: spaceForm.value.type,
      posX: spaceForm.value.posX === '' ? null : Number(spaceForm.value.posX),
      posY: spaceForm.value.posY === '' ? null : Number(spaceForm.value.posY),
    })
    spaceForm.value = { label: '', type: 'STANDARD', posX: '', posY: '' }
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Espacio añadido al layout.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadDetails(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function saveAccess(): Promise<void> {
  if (!selectedLotId.value || !accessForm.value.name.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post(`/parking-lots/${selectedLotId.value}/accesses`, {
      name: accessForm.value.name.trim(),
      type: accessForm.value.type,
      flowCountingEnabled: accessForm.value.flowCountingEnabled,
    })
    accessForm.value = { name: '', type: 'ENTRY', flowCountingEnabled: true }
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Acceso añadido.'
    noticeOpen.value = true
    await loadDetails(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

function statusText(status: Space['status']): string {
  if (status === 'OCCUPIED') return 'Ocupado'
  if (status === 'FREE') return 'Libre'
  return 'Sin dato'
}

function spaceText(space: Space): string {
  const status = statusText(space.status)
  return space.type === 'ACCESSIBLE' ? `Accesible · ${status}` : status
}

/** "06:00:00" -> "06:00". */
function hourMinute(time: string): string {
  return time.slice(0, 5)
}

function statusColor(status: Space['status']): string {
  if (status === 'FREE') return 'success'
  if (status === 'OCCUPIED') return 'warning'
  return 'grey'
}

// A dialog's error belongs to the dialog: closing it discards the error.
watch(dialogOpen, (open) => {
  if (!open) error.value = ''
})

onMounted(loadLots)
</script>

<template>
  <PageHeader
    eyebrow="Configuración institucional"
    title="Estacionamientos y layout"
    subtitle="Organiza las zonas, los niveles, los espacios y los accesos de cada sede."
  >
    <template #actions>
      <v-btn
        color="primary"
        prepend-icon="mdi-plus"
        class="text-none"
        @click="openDialog('lot')"
      >
        Nuevo estacionamiento
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error && !dialogOpen" type="error" variant="tonal" class="mb-5" role="alert">
    {{ error }}
  </v-alert>
  <v-alert type="info" variant="tonal" class="mb-5" role="note">
    El backend permite consultar y añadir elementos del layout y accesos. La edición, eliminación y publicación del layout aún no están disponibles en su API.
  </v-alert>

  <v-card class="surface-card mb-5">
    <v-card-text class="d-flex flex-wrap align-center justify-space-between ga-4 pa-5">
      <div class="d-flex align-center ga-3">
        <div class="stat-icon"><v-icon icon="mdi-parking" /></div>
        <div>
          <div class="section-title">Sede seleccionada</div>
          <div class="section-caption mt-1">Las zonas y accesos corresponden a este estacionamiento</div>
        </div>
      </div>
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
        no-data-text="No hay estacionamientos"
        @update:model-value="(id: number) => loadDetails(id)"
      />
    </v-card-text>
  </v-card>

  <v-card v-if="selectedLot" class="surface-card mb-5">
    <v-card-text class="d-flex flex-wrap justify-space-between align-center ga-4 pa-5">
      <div>
        <div class="d-flex align-center ga-2">
          <div class="section-title">{{ selectedLot.name }}</div>
          <v-chip size="x-small" color="success" variant="tonal">
            {{ selectedLot.active ? 'Activo' : 'Inactivo' }}
          </v-chip>
        </div>
        <div class="section-caption mt-1">
          {{ selectedLot.address || 'Dirección no registrada' }}
          <span v-if="selectedLot.opensAt && selectedLot.closesAt"> · {{ hourMinute(selectedLot.opensAt) }}–{{ hourMinute(selectedLot.closesAt) }}</span>
        </div>
      </div>
      <div class="d-flex flex-wrap ga-5">
        <div><div class="section-caption">Umbral de saturación</div><div class="font-weight-bold">{{ selectedLot.saturationThresholdPct }}%</div></div>
        <div><div class="section-caption">Baja disponibilidad</div><div class="font-weight-bold">{{ selectedLot.lowAvailabilityPct }}%</div></div>
        <div><div class="section-caption">Versión de layout</div><div class="font-weight-bold">{{ selectedLot.layoutVersion }}</div></div>
      </div>
    </v-card-text>
  </v-card>

  <v-card v-if="selectedLot" class="surface-card">
    <v-tabs v-model="activeTab" color="primary" class="px-4">
      <v-tab value="layout" prepend-icon="mdi-floor-plan">Zonas y layout</v-tab>
      <v-tab value="accesses" prepend-icon="mdi-boom-gate">Accesos</v-tab>
      <v-tab value="configuration" prepend-icon="mdi-tune-variant">Configuración</v-tab>
    </v-tabs>
    <v-divider class="soft-divider" />
    <v-window v-model="activeTab">
      <v-window-item value="layout">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-4">
            <div>
              <div class="section-title">Estructura del estacionamiento</div>
              <div class="section-caption mt-1">{{ zones.length }} zonas configuradas</div>
            </div>
            <v-btn color="primary" variant="tonal" prepend-icon="mdi-plus" class="text-none" @click="openDialog('zone')">
              Añadir zona
            </v-btn>
          </div>
          <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-4" />
          <div v-if="!zones.length && !loading && !error" class="empty-state">
            <div>
              <v-icon icon="mdi-map-outline" size="38" />
              <div class="font-weight-medium">Este estacionamiento todavía no tiene zonas</div>
              <div class="text-caption mt-1">Añade una zona para empezar a definir su layout.</div>
            </div>
          </div>
          <v-expansion-panels v-else-if="zones.length" variant="accordion">
            <v-expansion-panel v-for="zone in zones" :key="zone.id" class="zone-panel">
              <v-expansion-panel-title>
                <div class="d-flex align-center ga-3">
                  <v-avatar color="teal-lighten-5" size="38">
                    <v-icon icon="mdi-map-marker-radius-outline" color="primary" />
                  </v-avatar>
                  <div>
                    <div class="font-weight-bold">{{ zone.name }}</div>
                    <div class="text-caption text-medium-emphasis">
                      {{ zone.description || 'Sin descripción' }} · {{ (levelsByZone[zone.id] ?? []).length }} niveles
                    </div>
                  </div>
                </div>
              </v-expansion-panel-title>
              <v-expansion-panel-text>
                <div class="d-flex justify-end mb-3">
                  <v-btn size="small" variant="tonal" color="primary" prepend-icon="mdi-plus" class="text-none" @click.stop="openDialog('level', zone.id)">
                    Añadir nivel
                  </v-btn>
                </div>
                <div v-if="!(levelsByZone[zone.id] ?? []).length" class="text-caption text-medium-emphasis py-3">
                  Esta zona aún no tiene niveles.
                </div>
                <v-card
                  v-for="level in levelsByZone[zone.id] ?? []"
                  :key="level.id"
                  variant="outlined"
                  class="mb-3 rounded-lg"
                >
                  <v-card-text class="pa-4">
                    <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-3">
                      <div class="d-flex align-center ga-2">
                        <v-icon icon="mdi-layers-outline" color="primary" />
                        <span class="font-weight-bold">{{ level.name }}</span>
                        <v-chip size="x-small" variant="outlined">{{ (spacesByLevel[level.id] ?? []).length }} espacios</v-chip>
                      </div>
                      <v-btn size="small" variant="text" color="primary" prepend-icon="mdi-plus" class="text-none" @click="openDialog('space', level.id)">
                        Añadir espacio
                      </v-btn>
                    </div>
                    <div v-if="(spacesByLevel[level.id] ?? []).length" class="d-flex flex-wrap ga-2">
                      <v-chip
                        v-for="space in spacesByLevel[level.id] ?? []"
                        :key="space.id"
                        :color="statusColor(space.status)"
                        variant="tonal"
                        size="small"
                      >
                        {{ space.label }} · {{ spaceText(space) }}
                      </v-chip>
                    </div>
                    <div v-else class="text-caption text-medium-emphasis">Sin espacios registrados en este nivel.</div>
                  </v-card-text>
                </v-card>
              </v-expansion-panel-text>
            </v-expansion-panel>
          </v-expansion-panels>
        </v-card-text>
      </v-window-item>

      <v-window-item value="accesses">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex flex-wrap justify-space-between align-center ga-3 mb-4">
            <div>
              <div class="section-title">Entradas y salidas</div>
              <div class="section-caption mt-1">Controla los accesos y el conteo de flujo vehicular</div>
            </div>
            <v-btn color="primary" variant="tonal" prepend-icon="mdi-plus" class="text-none" @click="openDialog('access')">
              Añadir acceso
            </v-btn>
          </div>
          <v-table v-if="accesses.length" density="comfortable">
            <thead>
              <tr><th class="table-head">Acceso</th><th class="table-head">Tipo</th><th class="table-head">Conteo de flujo</th></tr>
            </thead>
            <tbody>
              <tr v-for="access in accesses" :key="access.id">
                <td class="table-cell font-weight-medium">{{ access.name }}</td>
                <td class="table-cell">{{ access.type === 'BIDIRECTIONAL' ? 'Bidireccional' : access.type === 'ENTRY' ? 'Entrada' : 'Salida' }}</td>
                <td class="table-cell">
                  <v-chip :color="access.flowCountingEnabled ? 'success' : 'grey'" variant="tonal" size="small">
                    {{ access.flowCountingEnabled ? 'Activado' : 'Desactivado' }}
                  </v-chip>
                </td>
              </tr>
            </tbody>
          </v-table>
          <div v-else-if="!loading && !error" class="empty-state">
            <div>
              <v-icon icon="mdi-boom-gate-outline" size="38" />
              <div class="font-weight-medium">No hay accesos registrados</div>
              <div class="text-caption mt-1">Añade una entrada, salida o acceso bidireccional.</div>
            </div>
          </div>
        </v-card-text>
      </v-window-item>
      <v-window-item value="configuration">
        <v-card-text class="pa-5 pa-md-6">
          <div class="section-title">Parámetros operativos</div>
          <div class="section-caption mt-1 mb-5">Configuración vigente para {{ selectedLot.name }}</div>
          <v-row>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Saturación</span><strong>{{ selectedLot.saturationThresholdPct }}%</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Batería baja</span><strong>{{ selectedLot.lowBatteryThresholdPct }}%</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Dispositivo obsoleto</span><strong>{{ selectedLot.staleAfterSeconds }} s</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Ventana de flujo</span><strong>{{ selectedLot.flowWindowMinutes }} min</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Margen de precisión</span><strong>{{ selectedLot.accuracyMarginPct }}%</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Baja disponibilidad</span><strong>{{ selectedLot.lowAvailabilityPct }}%</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Confirmar ocupación</span><strong>{{ selectedLot.occupiedDebounceS }} s</strong></div>
            </v-col>
            <v-col cols="12" sm="6" lg="4">
              <div class="config-item"><span>Confirmar espacio libre</span><strong>{{ selectedLot.freedDebounceS }} s</strong></div>
            </v-col>
          </v-row>
          <v-alert type="info" variant="tonal" class="mt-2" role="note">
            Estos valores se envían al crear el estacionamiento. La API aún no permite editar la configuración ni administrar reglas de alertas desde la web.
          </v-alert>
        </v-card-text>
      </v-window-item>
    </v-window>
  </v-card>

  <v-card v-else-if="!loading && !error" class="surface-card">
    <div class="empty-state">
      <div>
        <v-icon icon="mdi-parking" size="42" />
        <div class="font-weight-medium">Registra el primer estacionamiento</div>
        <div class="text-caption mt-1">Luego podrás organizar sus zonas, layout y accesos.</div>
      </div>
    </div>
  </v-card>

  <v-dialog v-model="dialogOpen" max-width="560" persistent>
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6 text-h6 font-weight-bold">
        {{ dialogKind === 'lot' ? 'Nuevo estacionamiento' : dialogKind === 'zone' ? 'Añadir zona' : dialogKind === 'level' ? 'Añadir nivel' : dialogKind === 'space' ? 'Añadir espacio' : 'Añadir acceso' }}
      </v-card-title>
      <v-card-text class="px-6">
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
        <template v-if="dialogKind === 'lot'">
          <v-text-field v-model="lotForm.name" label="Nombre" variant="outlined" required />
          <v-text-field v-model="lotForm.address" label="Dirección (opcional)" variant="outlined" />
          <div class="d-flex ga-3">
            <v-text-field v-model="lotForm.opensAt" label="Abre" type="time" variant="outlined" />
            <v-text-field v-model="lotForm.closesAt" label="Cierra" type="time" variant="outlined" />
          </div>
          <div class="text-caption text-medium-emphasis">Se aplican valores iniciales para saturación, batería, frescura y precisión; el backend no ofrece edición de estos parámetros todavía.</div>
        </template>
        <template v-else-if="dialogKind === 'zone'">
          <v-text-field v-model="zoneForm.name" label="Nombre de la zona" variant="outlined" required />
          <v-textarea v-model="zoneForm.description" label="Descripción (opcional)" variant="outlined" rows="2" />
        </template>
        <template v-else-if="dialogKind === 'level'">
          <v-text-field v-model="levelForm.name" label="Nombre del nivel" variant="outlined" required placeholder="Nivel 1, Sótano..." />
        </template>
        <template v-else-if="dialogKind === 'space'">
          <v-text-field v-model="spaceForm.label" label="Identificador del espacio" variant="outlined" required placeholder="A-01" />
          <v-select
            v-model="spaceForm.type"
            :items="[{ title: 'Estándar', value: 'STANDARD' }, { title: 'Accesible', value: 'ACCESSIBLE' }]"
            label="Tipo de espacio"
            variant="outlined"
          />
          <div class="d-flex ga-3">
            <v-text-field v-model="spaceForm.posX" label="Posición X (opcional)" type="number" variant="outlined" />
            <v-text-field v-model="spaceForm.posY" label="Posición Y (opcional)" type="number" variant="outlined" />
          </div>
        </template>
        <template v-else-if="dialogKind === 'access'">
          <v-text-field v-model="accessForm.name" label="Nombre del acceso" variant="outlined" required />
          <v-select
            v-model="accessForm.type"
            :items="[{ title: 'Entrada', value: 'ENTRY' }, { title: 'Salida', value: 'EXIT' }, { title: 'Bidireccional', value: 'BIDIRECTIONAL' }]"
            label="Tipo de acceso"
            variant="outlined"
          />
          <v-switch v-model="accessForm.flowCountingEnabled" label="Habilitar conteo de flujo" color="primary" hide-details />
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" class="text-none" :disabled="saving" @click="dialogOpen = false; dialogKind = null">Cancelar</v-btn>
        <v-btn
          color="primary"
          class="text-none"
          :loading="saving"
          :disabled="!((dialogKind === 'lot' && lotForm.name.trim()) || (dialogKind === 'zone' && zoneForm.name.trim()) || (dialogKind === 'level' && levelForm.name.trim()) || (dialogKind === 'space' && spaceForm.label.trim()) || (dialogKind === 'access' && accessForm.name.trim()))"
          @click="dialogKind === 'lot' ? saveLot() : dialogKind === 'zone' ? saveZone() : dialogKind === 'level' ? saveLevel() : dialogKind === 'space' ? saveSpace() : saveAccess()"
        >
          Guardar
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="noticeOpen" color="success" timeout="3500" role="status">{{ notice }}</v-snackbar>
</template>

<style scoped>
.lot-select {
  width: min(100%, 340px);
  flex: 0 1 340px;
}

.zone-panel {
  border: 1px solid #e8eeee;
  border-radius: 12px !important;
}

.config-item {
  display: flex;
  min-height: 54px;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  border-bottom: 1px solid #edf1f0;
  color: #75898d;
  font-size: 0.84rem;
}

.config-item strong {
  color: #18363b;
  white-space: nowrap;
}
</style>
