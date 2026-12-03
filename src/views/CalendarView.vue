<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import type { CalendarEvent, ParkingLot, Zone } from '../types'

const lots = ref<ParkingLot[]>([])
const zones = ref<Zone[]>([])
const events = ref<CalendarEvent[]>([])
const selectedLotId = ref<number | null>(null)
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const noticeOpen = ref(false)
const dialogOpen = ref(false)
const selectedLot = computed(() => lots.value.find((lot) => lot.id === selectedLotId.value) ?? null)

function localDateTimeOffset(hours: number): string {
  const date = new Date(Date.now() + hours * 60 * 60 * 1000)
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
  return local.toISOString().slice(0, 16)
}

const form = ref({
  name: '',
  type: 'CAMPUS_EVENT',
  impact: 'MEDIUM',
  zoneId: null as number | null,
  startAt: localDateTimeOffset(1),
  endAt: localDateTimeOffset(3),
})
const upcomingEvents = computed(() =>
  events.value.filter((event) => !event.cancelledAt && Date.parse(event.endAt) >= Date.now()),
)
const pastEvents = computed(() =>
  events.value.filter((event) => event.cancelledAt || Date.parse(event.endAt) < Date.now()),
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
    if (selectedLotId.value) await loadEvents(selectedLotId.value)
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

async function loadEvents(lotId: number): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const [eventsResponse, zonesResponse] = await Promise.all([
      api.get<CalendarEvent[]>('/calendar-events', {
        params: {
          parkingLotId: lotId,
          from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          to: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString(),
        },
      }),
      api.get<Zone[]>(`/parking-lots/${lotId}/zones`),
    ])
    events.value = eventsResponse.data.filter(
      (event) => event.parkingLotId === lotId || event.parkingLotId === null,
    )
    zones.value = zonesResponse.data
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function openCreate(): void {
  error.value = ''
  form.value = {
    name: '',
    type: 'CAMPUS_EVENT',
    impact: 'MEDIUM',
    zoneId: null,
    startAt: localDateTimeOffset(1),
    endAt: localDateTimeOffset(3),
  }
  dialogOpen.value = true
}

async function createEvent(): Promise<void> {
  if (!selectedLotId.value || !form.value.name.trim() || !form.value.startAt || !form.value.endAt) return
  if (Date.parse(form.value.endAt) <= Date.parse(form.value.startAt)) {
    error.value = 'La hora de fin debe ser posterior al inicio.'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await api.post('/calendar-events', {
      parkingLotId: selectedLotId.value,
      zoneId: form.value.zoneId,
      name: form.value.name.trim(),
      startAt: new Date(form.value.startAt).toISOString(),
      endAt: new Date(form.value.endAt).toISOString(),
      type: form.value.type,
      impact: form.value.impact,
    })
    dialogOpen.value = false
    notice.value = 'Evento añadido al calendario.'
    noticeOpen.value = true
    await loadEvents(selectedLotId.value)
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function cancelEvent(event: CalendarEvent): Promise<void> {
  if (!window.confirm(`¿Cancelar el evento “${event.name}”?`)) return
  error.value = ''
  try {
    await api.patch(`/calendar-events/${event.id}`, { status: 'CANCELLED' })
    notice.value = 'El evento se canceló y permanece en el historial.'
    noticeOpen.value = true
    if (selectedLotId.value) await loadEvents(selectedLotId.value)
  } catch (requestError) {
    error.value = errorMessage(requestError)
  }
}

function eventTypeLabel(type: CalendarEvent['type']): string {
  return {
    CLASSES: 'Clases',
    EXAMS: 'Exámenes',
    RECESS: 'Receso',
    CAMPUS_EVENT: 'Evento del campus',
  }[type]
}

function dateTime(value: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(new Date(value))
}

// A dialog's error belongs to the dialog: closing it discards the error.
watch(dialogOpen, (open) => {
  if (!open) error.value = ''
})

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Contexto académico"
    title="Calendario del campus"
    subtitle="Programa eventos que pueden influir en la demanda y en los pronósticos."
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
        @update:model-value="(id: number) => loadEvents(id)"
      />
      <v-btn color="primary" prepend-icon="mdi-plus" class="text-none" :disabled="!selectedLotId" @click="openCreate">
        Programar evento
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error && !dialogOpen" type="error" variant="tonal" class="mb-5" role="alert">{{ error }}</v-alert>
  <v-alert type="info" variant="tonal" class="mb-5" role="note">
    Al cancelar un evento, el backend lo conserva en el historial. No se puede editar ni reactivar: registra uno nuevo si necesitas cambiarlo.
  </v-alert>

  <v-row class="mb-4">
    <v-col cols="12" md="7">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex justify-space-between align-center mb-4">
            <div>
              <div class="section-title">Próximos eventos</div>
              <div class="section-caption mt-1">{{ selectedLot?.name || 'Selecciona un estacionamiento' }}</div>
            </div>
            <v-chip color="primary" variant="tonal">{{ upcomingEvents.length }} programados</v-chip>
          </div>
          <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-3" />
          <div v-if="upcomingEvents.length" class="event-list">
            <div v-for="event in upcomingEvents" :key="event.id" class="event-row">
              <div class="event-date">
                <v-icon icon="mdi-calendar-clock-outline" color="primary" />
              </div>
              <div class="flex-grow-1">
                <div class="d-flex flex-wrap align-center ga-2">
                  <span class="font-weight-bold">{{ event.name }}</span>
                  <v-chip size="x-small" variant="tonal" color="info">{{ eventTypeLabel(event.type) }}</v-chip>
                  <v-chip v-if="event.impact" size="x-small" :color="event.impact === 'HIGH' ? 'error' : event.impact === 'MEDIUM' ? 'warning' : 'success'" variant="tonal">
                    Impacto {{ event.impact === 'HIGH' ? 'alto' : event.impact === 'MEDIUM' ? 'medio' : 'bajo' }}
                  </v-chip>
                </div>
                <div class="text-caption text-medium-emphasis mt-1">
                  {{ dateTime(event.startAt) }} — {{ dateTime(event.endAt) }}
                  <span v-if="event.zoneId"> · {{ zones.find((zone) => zone.id === event.zoneId)?.name ?? 'Zona' }}</span>
                  <span v-else> · Todo el estacionamiento</span>
                </div>
              </div>
              <v-btn icon="mdi-close-circle-outline" variant="text" color="error" aria-label="Cancelar evento" @click="cancelEvent(event)" />
            </div>
          </div>
          <div v-else-if="!loading && !error" class="empty-state">
            <div>
              <v-icon icon="mdi-calendar-blank-outline" size="38" />
              <div class="font-weight-medium">No hay próximos eventos</div>
              <div class="text-caption mt-1">Agrega clases, exámenes, recesos o eventos del campus.</div>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" md="5">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="section-title mb-1">Impacto en la operación</div>
          <div class="section-caption mb-5">Usa el contexto del campus para interpretar la demanda</div>
          <div class="impact-guide">
            <div class="impact-item">
              <v-avatar color="red-lighten-5" size="38"><v-icon icon="mdi-trending-up" color="error" /></v-avatar>
              <div><div class="font-weight-bold">Impacto alto</div><div class="text-caption text-medium-emphasis">Conciertos, ceremonias y convocatorias masivas.</div></div>
            </div>
            <v-divider class="soft-divider" />
            <div class="impact-item">
              <v-avatar color="orange-lighten-5" size="38"><v-icon icon="mdi-account-group-outline" color="warning" /></v-avatar>
              <div><div class="font-weight-bold">Impacto medio</div><div class="text-caption text-medium-emphasis">Exámenes, actividades académicas y eventos locales.</div></div>
            </div>
            <v-divider class="soft-divider" />
            <div class="impact-item">
              <v-avatar color="green-lighten-5" size="38"><v-icon icon="mdi-weather-sunny" color="success" /></v-avatar>
              <div><div class="font-weight-bold">Impacto bajo</div><div class="text-caption text-medium-emphasis">Cambios menores en el flujo habitual.</div></div>
            </div>
          </div>
          <div class="quiet-alert pa-3 mt-5">
            Los pronósticos se regeneran cuando se registra o cancela un evento que afecta el corto plazo.
          </div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-card v-if="pastEvents.length" class="surface-card">
    <v-card-text class="pa-5">
      <div class="section-title mb-1">Historial reciente</div>
      <div class="section-caption mb-3">Eventos pasados o cancelados</div>
      <v-list class="pa-0">
        <v-list-item v-for="event in pastEvents.slice(0, 8)" :key="event.id" class="px-0">
          <template #prepend><v-icon icon="mdi-calendar-check-outline" color="medium-emphasis" class="mr-3" /></template>
          <v-list-item-title class="text-body-2 font-weight-medium">{{ event.name }}</v-list-item-title>
          <v-list-item-subtitle>{{ eventTypeLabel(event.type) }} · {{ dateTime(event.startAt) }}</v-list-item-subtitle>
          <template #append>
            <v-chip size="small" :color="event.cancelledAt ? 'error' : 'grey'" variant="tonal">
              {{ event.cancelledAt ? 'Cancelado' : 'Finalizado' }}
            </v-chip>
          </template>
        </v-list-item>
      </v-list>
    </v-card-text>
  </v-card>

  <v-dialog v-model="dialogOpen" max-width="600" persistent>
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6 text-h6 font-weight-bold">Programar evento del campus</v-card-title>
      <v-card-text class="px-6">
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
        <v-text-field v-model="form.name" label="Nombre del evento" variant="outlined" required />
        <div class="d-flex ga-3">
          <v-select
            v-model="form.type"
            :items="[{ title: 'Evento del campus', value: 'CAMPUS_EVENT' }, { title: 'Clases', value: 'CLASSES' }, { title: 'Exámenes', value: 'EXAMS' }, { title: 'Receso', value: 'RECESS' }]"
            label="Tipo"
            variant="outlined"
          />
          <v-select
            v-model="form.impact"
            :items="[{ title: 'Bajo', value: 'LOW' }, { title: 'Medio', value: 'MEDIUM' }, { title: 'Alto', value: 'HIGH' }]"
            label="Impacto previsto"
            variant="outlined"
          />
        </div>
        <v-select
          v-model="form.zoneId"
          :items="zones"
          item-title="name"
          item-value="id"
          label="Alcance"
          variant="outlined"
          clearable
          hint="Sin zona seleccionada: aplica a todo el estacionamiento."
          persistent-hint
        />
        <div class="d-flex ga-3 mt-4">
          <v-text-field v-model="form.startAt" label="Inicio" type="datetime-local" variant="outlined" />
          <v-text-field v-model="form.endAt" label="Fin" type="datetime-local" variant="outlined" />
        </div>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" class="text-none" :disabled="saving" @click="dialogOpen = false">Cancelar</v-btn>
        <v-btn color="primary" class="text-none" :loading="saving" :disabled="!form.name.trim()" @click="createEvent">Guardar evento</v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="noticeOpen" color="success" timeout="3500" role="status">{{ notice }}</v-snackbar>
</template>

<style scoped>
.lot-select {
  width: min(100%, 300px);
}

.event-list,
.impact-guide {
  display: flex;
  flex-direction: column;
}

.event-row {
  display: flex;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid #edf1f0;
  padding: 16px 0;
}

.event-row:last-child {
  border-bottom: 0;
}

.event-date {
  display: grid;
  width: 40px;
  height: 40px;
  flex: 0 0 40px;
  place-items: center;
  border-radius: 12px;
  background: #e9f5f1;
}

.impact-item {
  display: flex;
  align-items: center;
  gap: 13px;
  padding: 17px 0;
}
</style>
