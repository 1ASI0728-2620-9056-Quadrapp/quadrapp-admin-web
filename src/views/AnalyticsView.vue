<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import type {
  AccuracyReport,
  Forecast,
  Occupancy,
  OccupancySnapshot,
  ParkingLot,
  Zone,
} from '../types'

interface AccuracySummary {
  evaluatedForecasts: number
  meanAbsoluteErrorPct: number | null
  withinMarginPct: number | null
}

/** Forecasts are kept 7 days, so accuracy is read over that window. */
const accuracyWindowMs = 7 * 24 * 60 * 60 * 1000

interface TrendPoint {
  at: string
  occupancy: number
}

const lots = ref<ParkingLot[]>([])
const selectedLotId = ref<number | null>(null)
const current = ref<Occupancy | null>(null)
const metrics = ref<AccuracySummary | null>(null)
const forecasts = ref<Forecast[]>([])
const trend = ref<TrendPoint[]>([])
const currentLoaded = ref(false)
const metricsLoaded = ref(false)
const forecastsLoaded = ref(false)
const historyLoaded = ref(false)
const loading = ref(false)
const error = ref('')
const warnings = ref<string[]>([])

const selectedLot = computed(() => lots.value.find((lot) => lot.id === selectedLotId.value) ?? null)
const currentPct = computed(() => {
  const known = (current.value?.freeCount ?? 0) + (current.value?.occupiedCount ?? 0)
  return known ? Math.round(((current.value?.occupiedCount ?? 0) / known) * 100) : null
})
const chartPoints = computed(() =>
  trend.value.map((point, index) => {
    const x = trend.value.length < 2 ? 350 : 30 + (index / (trend.value.length - 1)) * 640
    const y = 175 - (point.occupancy / 100) * 145
    return { ...point, x, y }
  }),
)
const chartLine = computed(() =>
  chartPoints.value.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' '),
)
const chartArea = computed(() =>
  chartPoints.value.length
    ? `${chartLine.value} L ${chartPoints.value.at(-1)?.x} 190 L ${chartPoints.value[0]?.x} 190 Z`
    : '',
)

/** Weighted by evaluated forecasts across model versions and horizons. */
function summarizeAccuracy(report: AccuracyReport): AccuracySummary {
  const evaluated = report.models.reduce((total, model) => total + model.evaluatedForecasts, 0)
  if (!report.computable || evaluated === 0) {
    return { evaluatedForecasts: evaluated, meanAbsoluteErrorPct: null, withinMarginPct: null }
  }
  const weighted = (pick: (model: AccuracyReport['models'][number]) => number | null) =>
    report.models.reduce((total, model) => total + (pick(model) ?? 0) * model.evaluatedForecasts, 0) /
    evaluated
  return {
    evaluatedForecasts: evaluated,
    meanAbsoluteErrorPct: weighted((model) => model.meanAbsoluteErrorPct),
    withinMarginPct: weighted((model) => model.withinMarginPct),
  }
}

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  warnings.value = []
  current.value = null
  metrics.value = null
  forecasts.value = []
  trend.value = []
  currentLoaded.value = false
  metricsLoaded.value = false
  forecastsLoaded.value = false
  historyLoaded.value = false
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
  warnings.value = []
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  const now = new Date()
  try {
    const [occupancyResult, metricsResult, forecastsResult, zonesResult] = await Promise.allSettled([
      api.get<Occupancy>(`/parking-lots/${lotId}/occupancy`),
      api.get<AccuracyReport>('/analytics/prediction-accuracy', {
        params: {
          parkingLotId: lotId,
          from: new Date(now.getTime() - accuracyWindowMs).toISOString(),
          to: now.toISOString(),
        },
      }),
      api.get<Forecast[]>(`/parking-lots/${lotId}/forecasts`),
      api.get<Zone[]>(`/parking-lots/${lotId}/zones`),
    ])
    if (occupancyResult.status === 'fulfilled') {
      current.value = occupancyResult.value.data
      currentLoaded.value = true
    }
    else warnings.value.push(`Ocupación actual: ${errorMessage(occupancyResult.reason)}.`)
    if (metricsResult.status === 'fulfilled') {
      metrics.value = summarizeAccuracy(metricsResult.value.data)
      metricsLoaded.value = true
    }
    else warnings.value.push(`Precisión: ${errorMessage(metricsResult.reason)}.`)
    if (forecastsResult.status === 'fulfilled') {
      forecasts.value = forecastsResult.value.data
      forecastsLoaded.value = true
    }
    else warnings.value.push(`Pronósticos: ${errorMessage(forecastsResult.reason)}.`)

    if (zonesResult.status === 'rejected') {
      warnings.value.push(`Zonas: ${errorMessage(zonesResult.reason)}.`)
      trend.value = []
    } else {
      const snapshotsResult = await Promise.allSettled(
        zonesResult.value.data.map((zone) =>
          api.get<OccupancySnapshot[]>(`/zones/${zone.id}/occupancy-snapshots`, {
            params: { from: since.toISOString(), to: now.toISOString() },
          }),
        ),
      )
      historyLoaded.value =
        zonesResult.value.data.length === 0 ||
        snapshotsResult.some((result) => result.status === 'fulfilled')
      const aggregated = new Map<string, { occupied: number; known: number }>()
      snapshotsResult.forEach((result, index) => {
        if (result.status === 'rejected') {
          warnings.value.push(
            `Historial de ${zonesResult.value.data[index].name}: ${errorMessage(result.reason)}.`,
          )
          return
        }
        result.value.data.forEach((snapshot) => {
          const point = aggregated.get(snapshot.takenAt) ?? { occupied: 0, known: 0 }
          point.occupied += snapshot.occupiedCount
          point.known += snapshot.occupiedCount + snapshot.freeCount
          aggregated.set(snapshot.takenAt, point)
        })
      })
      trend.value = [...aggregated.entries()]
        .filter(([, point]) => point.known > 0)
        .sort(([a], [b]) => Date.parse(a) - Date.parse(b))
        .map(([at, point]) => ({ at, occupancy: (point.occupied / point.known) * 100 }))
    }
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function percentage(value: number | null | undefined): string {
  return value == null ? '—' : `${Number(value).toFixed(1)}%`
}

function hourLabel(value: string | undefined): string {
  if (!value) return ''
  return new Intl.DateTimeFormat('es-PE', { hour: '2-digit', minute: '2-digit' }).format(new Date(value))
}

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Datos para decidir"
    title="Analítica y precisión"
    subtitle="Compara la ocupación observada con los pronósticos y revisa cómo evoluciona la demanda."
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
        @update:model-value="(id: number) => loadLot(id)"
      />
    </template>
  </PageHeader>

  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
  <v-alert v-for="warning in warnings" :key="warning" type="warning" variant="tonal" density="compact" class="mb-2" role="status">
    {{ warning }}
  </v-alert>

  <v-row class="mb-4">
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon"><v-icon icon="mdi-car-multiple" /></div>
          <div class="stat-value">{{ currentLoaded && currentPct != null ? `${currentPct}%` : '—' }}</div>
          <div class="stat-label">Ocupación actual · {{ current?.occupiedCount ?? '—' }} ocupados de {{ current?.totalSpaces ?? '—' }}</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon" style="background: #eef2fa; color: #5c6eaa"><v-icon icon="mdi-check-decagram-outline" /></div>
          <div class="stat-value">{{ metricsLoaded ? metrics?.evaluatedForecasts : '—' }}</div>
          <div class="stat-label">Pronósticos evaluados · últimos 7 días</div>
        </v-card-text>
      </v-card>
    </v-col>
    <v-col cols="12" sm="4">
      <v-card class="surface-card stat-card">
        <v-card-text class="pa-5">
          <div class="stat-icon" style="background: #fff4e6; color: #b67a23"><v-icon icon="mdi-target" /></div>
          <div class="stat-value">{{ metricsLoaded ? percentage(metrics?.meanAbsoluteErrorPct) : '—' }}</div>
          <div class="stat-label">Error absoluto medio · {{ metricsLoaded ? percentage(metrics?.withinMarginPct) : '—' }} dentro del margen</div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-row>
    <v-col cols="12" xl="7">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex justify-space-between align-start ga-3 mb-4">
            <div>
              <div class="section-title">Comportamiento de ocupación</div>
              <div class="section-caption mt-1">Últimas 24 horas · {{ selectedLot?.name || '—' }}</div>
            </div>
            <v-chip size="small" variant="tonal" color="primary">Datos por zona</v-chip>
          </div>
          <div v-if="chartPoints.length" class="chart-wrap">
            <svg viewBox="0 0 700 220" role="img" aria-label="Gráfico de ocupación histórica de las últimas 24 horas">
              <defs>
                <linearGradient id="occupancyGradient" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stop-color="#57b6a1" stop-opacity=".24" />
                  <stop offset="100%" stop-color="#57b6a1" stop-opacity="0" />
                </linearGradient>
              </defs>
              <line v-for="line in [30, 78, 126, 174]" :key="line" x1="30" :y1="line" x2="670" :y2="line" class="chart-grid" />
              <text x="0" y="34" class="chart-label">100%</text>
              <text x="8" y="130" class="chart-label">50%</text>
              <path :d="chartArea" class="chart-area" />
              <path :d="chartLine" class="chart-line" />
              <circle v-for="point in chartPoints.filter((_, i) => i % Math.max(1, Math.ceil(chartPoints.length / 10)) === 0)" :key="point.at" :cx="point.x" :cy="point.y" r="4" class="chart-dot" />
            </svg>
            <div class="d-flex justify-space-between px-1 text-caption text-medium-emphasis">
              <span>{{ hourLabel(trend[0]?.at) }}</span>
              <span>{{ hourLabel(trend[Math.floor(trend.length / 2)]?.at) }}</span>
              <span>{{ hourLabel(trend.at(-1)?.at) }}</span>
            </div>
          </div>
          <div v-else-if="historyLoaded && !loading && !trend.length" class="empty-state">
            <div>
              <v-icon icon="mdi-chart-timeline-variant" size="38" />
              <div class="font-weight-medium">Aún no hay historial suficiente</div>
              <div class="text-caption mt-1">La serie se construye con snapshots de ocupación por zona.</div>
            </div>
          </div>
          <v-progress-linear v-if="loading" indeterminate color="primary" />
          <v-divider class="my-4 soft-divider" />
          <div class="d-flex flex-wrap justify-space-between ga-3">
            <div>
              <div class="section-caption">Margen de precisión configurado</div>
              <div class="font-weight-bold">{{ selectedLot?.accuracyMarginPct ?? '—' }}%</div>
            </div>
            <div>
              <div class="section-caption">Espacios sin estado conocido</div>
              <div class="font-weight-bold">{{ current?.unknownCount ?? '—' }}</div>
            </div>
            <div>
              <div class="section-caption">Última consolidación</div>
              <div class="font-weight-bold">{{ current?.takenAt ? hourLabel(current.takenAt) : '—' }}</div>
            </div>
          </div>
        </v-card-text>
      </v-card>
    </v-col>

    <v-col cols="12" xl="5">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex justify-space-between align-center mb-4">
            <div>
              <div class="section-title">Pronóstico por horizonte</div>
              <div class="section-caption mt-1">Última ejecución registrada</div>
            </div>
            <v-icon icon="mdi-crystal-ball" color="primary" />
          </div>
          <div v-if="forecasts.length" class="forecast-list">
            <div v-for="forecast in forecasts" :key="forecast.id" class="forecast-row">
              <div class="forecast-time">
                <span class="text-body-2 font-weight-bold">{{ forecast.horizonMinutes }} min</span>
                <span class="text-caption text-medium-emphasis">{{ hourLabel(forecast.targetAt) }}</span>
              </div>
              <div class="forecast-bar-wrap">
                <div class="forecast-track">
                  <div class="forecast-fill" :style="{ width: `${Math.min(100, Math.max(0, forecast.expectedOccupancyPct))}%` }" />
                </div>
                <div class="text-caption text-medium-emphasis mt-1">
                  {{ forecast.method }} · confianza {{ forecast.confidenceLevel }}
                </div>
              </div>
              <div class="forecast-value">{{ percentage(forecast.expectedOccupancyPct) }}</div>
            </div>
          </div>
          <div v-else-if="forecastsLoaded && !loading && !forecasts.length" class="empty-state" style="min-height: 190px">
            <div>
              <v-icon icon="mdi-crystal-ball" size="38" />
              <div class="font-weight-medium">Sin pronósticos disponibles</div>
              <div class="text-caption mt-1">El sistema genera los pronósticos de forma automática cuando hay espacios con estado conocido.</div>
            </div>
          </div>
          <v-divider class="my-5 soft-divider" />
          <div class="quiet-alert pa-3">
            La precisión muestra el error medio de pronósticos ya evaluados contra la ocupación observada; no es una garantía de disponibilidad.
          </div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>
</template>

<style scoped>
.lot-select {
  width: min(100%, 300px);
}

.chart-wrap svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
}

.chart-label {
  fill: #8a9a9d;
  font-size: 11px;
}

.forecast-list {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.forecast-row {
  display: grid;
  grid-template-columns: 58px minmax(0, 1fr) 58px;
  align-items: center;
  gap: 12px;
}

.forecast-time {
  display: flex;
  flex-direction: column;
}

.forecast-track {
  height: 8px;
  overflow: hidden;
  border-radius: 12px;
  background: #edf2f1;
}

.forecast-fill {
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #73c2ac, #218b7e);
}

.forecast-value {
  color: #17333a;
  font-weight: 800;
  text-align: right;
}
</style>
