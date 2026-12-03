<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, errorMessage } from '../api'
import OnboardingStepper from '../components/OnboardingStepper.vue'
import PageHeader from '../components/PageHeader.vue'
import { dateTimeLabel, institutionStatusColor, institutionStatusLabel, userStatusLabel } from '../formatters'
import type { Institution, InstitutionDirectoryEntry, InstitutionStatus, OnboardingRequest } from '../types'

const route = useRoute()
const router = useRouter()
const institutions = ref<InstitutionDirectoryEntry[]>([])
const search = ref('')
const status = ref<InstitutionStatus | null>(null)
const loading = ref(false)
const error = ref('')
const notice = ref('')
const onboardingOpen = ref(route.query.new === '1')
const statusOptions = [
  { title: 'Activa', value: 'ACTIVE' },
  { title: 'Onboarding', value: 'ONBOARDING' },
  { title: 'Inactiva', value: 'INACTIVE' },
]

async function load(): Promise<void> {
  loading.value = true
  error.value = ''
  try {
    const params: Record<string, string> = {}
    if (search.value.trim()) params.search = search.value.trim()
    if (status.value) params.status = status.value
    const { data } = await api.get<InstitutionDirectoryEntry[]>('/iam/institutions', { params })
    institutions.value = data
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function closeOnboarding(): void {
  onboardingOpen.value = false
  if (route.query.new) void router.replace({ query: {} })
}

async function onCreated(institution: Institution, request: OnboardingRequest): Promise<void> {
  closeOnboarding()
  notice.value = `${institution.name} quedó registrada en onboarding. Enviamos la invitación a ${request.adminEmail}.`
  await load()
}

function open(institution: InstitutionDirectoryEntry): void {
  void router.push({ name: 'institution', params: { institutionId: institution.id } })
}

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Plataforma"
    title="Universidades"
    subtitle="Directorio de universidades con su estado, dominios de correo y primer administrador."
  >
    <template #actions>
      <v-btn color="primary" prepend-icon="mdi-plus" class="text-none" @click="onboardingOpen = true">
        Registrar universidad
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="notice" type="success" variant="tonal" class="mb-4" role="status" closable @click:close="notice = ''">
    {{ notice }}
  </v-alert>
  <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>

  <v-card class="surface-card">
    <v-card-text class="pa-5 pa-md-6">
      <div class="d-flex flex-wrap ga-3 mb-4">
        <v-text-field
          v-model="search"
          label="Busca por nombre, dominio o administrador"
          prepend-inner-icon="mdi-magnify"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 380px"
          @keydown.enter="load"
          @click:clear="search = ''; load()"
        />
        <v-select
          v-model="status"
          :items="statusOptions"
          label="Estado"
          density="compact"
          variant="outlined"
          hide-details
          clearable
          style="max-width: 220px"
          @update:model-value="load"
        />
      </div>
      <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-2" />

      <v-table v-if="institutions.length" data-test="institutions" density="comfortable">
        <thead>
          <tr>
            <th class="table-head">Universidad</th>
            <th class="table-head">Estado</th>
            <th class="table-head">Dominios</th>
            <th class="table-head">Primer administrador</th>
            <th class="table-head">Alta</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="institution in institutions"
            :key="institution.id"
            :data-test="`institution-${institution.id}`"
            class="clickable-row"
            tabindex="0"
            @click="open(institution)"
            @keydown.enter="open(institution)"
          >
            <td class="table-cell font-weight-medium">{{ institution.name }}</td>
            <td class="table-cell">
              <v-chip size="small" variant="tonal" :color="institutionStatusColor(institution.status)">
                {{ institutionStatusLabel(institution.status) }}
              </v-chip>
            </td>
            <td class="table-cell">{{ institution.domains.map((domain) => domain.domain).join(', ') || '—' }}</td>
            <td class="table-cell">
              <template v-if="institution.firstAdministrator">
                <div>{{ institution.firstAdministrator.email }}</div>
                <div class="text-caption text-medium-emphasis">
                  {{ userStatusLabel(institution.firstAdministrator.status) }}
                </div>
              </template>
              <span v-else>—</span>
            </td>
            <td class="table-cell">{{ dateTimeLabel(institution.createdAt) }}</td>
          </tr>
        </tbody>
      </v-table>
      <div v-else-if="!loading" class="empty-state">
        <div>
          <v-icon icon="mdi-school-outline" size="38" />
          <div class="font-weight-medium">No hay universidades para mostrar</div>
          <div class="text-caption mt-1">Registra una universidad o cambia los filtros.</div>
        </div>
      </div>
    </v-card-text>
  </v-card>

  <v-dialog :model-value="onboardingOpen" max-width="640" persistent @update:model-value="!$event && closeOnboarding()">
    <v-card class="pa-6">
      <div class="eyebrow mb-2">Alta en 3 pasos</div>
      <h2 class="section-title mb-4">Registrar universidad</h2>
      <OnboardingStepper @created="onCreated" @cancel="closeOnboarding" />
    </v-card>
  </v-dialog>
</template>
