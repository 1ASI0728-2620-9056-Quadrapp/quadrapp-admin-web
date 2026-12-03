<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { api, errorMessage } from '../api'
import PageHeader from '../components/PageHeader.vue'
import { activeSession } from '../session'
import type { InstitutionDomain, InstitutionUser } from '../types'

const institutionId = computed(() => activeSession.value?.user.institutionId ?? null)
const domains = ref<InstitutionDomain[]>([])
const users = ref<InstitutionUser[]>([])
const loading = ref(false)
const saving = ref(false)
const error = ref('')
const notice = ref('')
const noticeOpen = ref(false)
const dialogOpen = ref(false)
const dialogKind = ref<'domain' | 'invite' | null>(null)
const domainInput = ref('')
const inviteForm = ref({ email: '', role: 'OPERATOR' })
const roleOptions = ref([
  { title: 'Operador', value: 'OPERATOR' },
  { title: 'Administrador', value: 'ADMIN' },
])

const admins = computed(() => users.value.filter((user) => user.role === 'ADMIN'))
const operators = computed(() => users.value.filter((user) => user.role === 'OPERATOR'))

async function load(): Promise<void> {
  if (!institutionId.value) {
    error.value = 'La sesión no incluye una institución asociada. Contacta al administrador del sistema.'
    return
  }
  loading.value = true
  error.value = ''
  try {
    const [domainsResponse, usersResponse, rolesResponse] = await Promise.all([
      api.get<InstitutionDomain[]>(`/iam/institutions/${institutionId.value}/domains`),
      api.get<InstitutionUser[]>(`/iam/institutions/${institutionId.value}/users`),
      api.get<{ name: string }[]>('/iam/roles'),
    ])
    domains.value = domainsResponse.data
    users.value = usersResponse.data
    roleOptions.value = rolesResponse.data.map(({ name }) => ({
      title: name === 'ADMIN' ? 'Administrador' : 'Operador',
      value: name,
    }))
  } catch (loadError) {
    error.value = errorMessage(loadError)
  } finally {
    loading.value = false
  }
}

function openDialog(kind: NonNullable<typeof dialogKind.value>): void {
  error.value = ''
  dialogKind.value = kind
  dialogOpen.value = true
  if (kind === 'domain') domainInput.value = ''
  else inviteForm.value = { email: '', role: 'OPERATOR' }
}

async function addDomain(): Promise<void> {
  if (!institutionId.value || !domainInput.value.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post(`/iam/institutions/${institutionId.value}/domains`, {
      domain: domainInput.value.trim().replace(/^@/, '').toLowerCase(),
    })
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Dominio añadido. La verificación la completa el equipo de plataforma.'
    noticeOpen.value = true
    await load()
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

async function inviteUser(): Promise<void> {
  if (!institutionId.value || !inviteForm.value.email.trim()) return
  saving.value = true
  error.value = ''
  try {
    await api.post('/iam/invitations', {
      institutionId: institutionId.value,
      email: inviteForm.value.email.trim().toLowerCase(),
      role: inviteForm.value.role,
    })
    dialogOpen.value = false
    dialogKind.value = null
    notice.value = 'Invitación creada. El backend enviará el enlace de activación al correo.'
    noticeOpen.value = true
    await load()
  } catch (saveError) {
    error.value = errorMessage(saveError)
  } finally {
    saving.value = false
  }
}

function dateLabel(value: string | null): string {
  if (!value) return 'Pendiente de activación'
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(new Date(value))
}

function statusColor(status: string): string {
  if (status === 'ACTIVE' || status === 'ACCEPTED') return 'success'
  if (status === 'PENDING') return 'warning'
  return 'grey'
}

// A dialog's error belongs to the dialog: closing it discards the error.
watch(dialogOpen, (open) => {
  if (!open) error.value = ''
})

onMounted(load)
</script>

<template>
  <PageHeader
    eyebrow="Acceso institucional"
    title="Equipo y dominios"
    subtitle="Administra quién puede acceder a la operación de tu universidad."
  >
    <template #actions>
      <v-btn variant="outlined" color="primary" prepend-icon="mdi-at" class="text-none" @click="openDialog('domain')">
        Añadir dominio
      </v-btn>
      <v-btn color="primary" prepend-icon="mdi-account-plus-outline" class="text-none" @click="openDialog('invite')">
        Invitar al equipo
      </v-btn>
    </template>
  </PageHeader>

  <v-alert v-if="error && !dialogOpen" type="error" variant="tonal" class="mb-5" role="alert">{{ error }}</v-alert>
  <v-alert type="info" variant="tonal" class="mb-5" role="note">
    Los dominios nuevos quedan pendientes de verificación. Solo el equipo PLATFORM_ADMIN puede verificarlos o retirarlos mediante el backend.
  </v-alert>

  <v-row>
    <v-col cols="12" xl="5">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex justify-space-between align-center mb-4">
            <div>
              <div class="section-title">Dominios autorizados</div>
              <div class="section-caption mt-1">Los correos deben pertenecer a un dominio registrado y verificado</div>
            </div>
            <v-avatar color="teal-lighten-5" size="38"><v-icon icon="mdi-domain" color="primary" /></v-avatar>
          </div>
          <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-3" />
          <v-list v-if="domains.length" class="pa-0">
            <v-list-item v-for="domain in domains" :key="domain.id" class="px-0">
              <template #prepend>
                <v-avatar color="blue-grey-lighten-5" size="38"><v-icon icon="mdi-at" color="blue-grey" /></v-avatar>
              </template>
              <v-list-item-title class="text-body-2 font-weight-bold">{{ domain.domain }}</v-list-item-title>
              <v-list-item-subtitle>{{ domain.verifiedAt ? `Verificado ${dateLabel(domain.verifiedAt)}` : 'Pendiente de verificación' }}</v-list-item-subtitle>
              <template #append>
                <v-chip :color="domain.verified ? 'success' : 'warning'" variant="tonal" size="small">
                  {{ domain.verified ? 'Verificado' : 'Pendiente' }}
                </v-chip>
              </template>
            </v-list-item>
          </v-list>
          <div v-else-if="!loading && !error" class="empty-state" style="min-height: 155px">
            <div><v-icon icon="mdi-domain-off" size="34" /><div class="font-weight-medium">No hay dominios registrados</div></div>
          </div>
        </v-card-text>
      </v-card>
    </v-col>

    <v-col cols="12" xl="7">
      <v-card class="surface-card h-100">
        <v-card-text class="pa-5 pa-md-6">
          <div class="d-flex justify-space-between align-center mb-4">
            <div>
              <div class="section-title">Personas del equipo</div>
              <div class="section-caption mt-1">{{ users.length }} cuentas asociadas a la institución</div>
            </div>
            <v-avatar color="indigo-lighten-5" size="38"><v-icon icon="mdi-account-group-outline" color="indigo" /></v-avatar>
          </div>
          <div class="d-flex flex-wrap ga-3 mb-4">
            <v-chip color="primary" variant="tonal">{{ admins.length }} administradores</v-chip>
            <v-chip color="info" variant="tonal">{{ operators.length }} operadores</v-chip>
          </div>
          <v-progress-linear v-if="loading" indeterminate color="primary" class="mb-3" />
          <v-table v-if="users.length" density="comfortable">
            <thead>
              <tr><th class="table-head">Integrante</th><th class="table-head">Rol</th><th class="table-head">Estado</th><th class="table-head">Último acceso</th></tr>
            </thead>
            <tbody>
              <tr v-for="user in users" :key="user.id">
                <td class="table-cell">
                  <div class="font-weight-medium">{{ user.fullName || user.email }}</div>
                  <div class="text-caption text-medium-emphasis">{{ user.email }}</div>
                </td>
                <td class="table-cell">{{ user.role === 'ADMIN' ? 'Administrador' : user.role === 'OPERATOR' ? 'Operador' : user.role }}</td>
                <td class="table-cell"><v-chip :color="statusColor(user.status)" size="small" variant="tonal">{{ user.status }}</v-chip></td>
                <td class="table-cell">{{ dateLabel(user.lastLoginAt) }}</td>
              </tr>
            </tbody>
          </v-table>
          <div v-else-if="!loading && !error" class="empty-state" style="min-height: 155px">
            <div><v-icon icon="mdi-account-multiple-outline" size="34" /><div class="font-weight-medium">No se encontraron cuentas del equipo</div></div>
          </div>
        </v-card-text>
      </v-card>
    </v-col>
  </v-row>

  <v-dialog v-model="dialogOpen" max-width="500" persistent>
    <v-card rounded="xl">
      <v-card-title class="pt-6 px-6 text-h6 font-weight-bold">
        {{ dialogKind === 'domain' ? 'Añadir dominio institucional' : 'Invitar a una persona' }}
      </v-card-title>
      <v-card-text class="px-6">
        <v-alert v-if="error" type="error" variant="tonal" class="mb-4" role="alert">{{ error }}</v-alert>
        <template v-if="dialogKind === 'domain'">
          <v-text-field
            v-model="domainInput"
            label="Dominio de correo"
            placeholder="universidad.edu"
            prepend-inner-icon="mdi-at"
            variant="outlined"
            hint="Escribe el dominio, sin el símbolo @."
            persistent-hint
          />
        </template>
        <template v-else>
          <v-text-field v-model="inviteForm.email" label="Correo institucional" type="email" autocomplete="email" variant="outlined" />
          <v-select v-model="inviteForm.role" :items="roleOptions" label="Rol" variant="outlined" />
          <div class="quiet-alert pa-3">La invitación se acepta desde el enlace enviado por correo. El backend valida que el dominio esté verificado.</div>
        </template>
      </v-card-text>
      <v-card-actions class="px-6 pb-5">
        <v-spacer />
        <v-btn variant="text" class="text-none" :disabled="saving" @click="dialogOpen = false; dialogKind = null">Cancelar</v-btn>
        <v-btn
          color="primary"
          class="text-none"
          :loading="saving"
          :disabled="dialogKind === 'domain' ? !domainInput.trim() : !/.+@.+\..+/.test(inviteForm.email)"
          @click="dialogKind === 'domain' ? addDomain() : inviteUser()"
        >
          {{ dialogKind === 'domain' ? 'Añadir dominio' : 'Enviar invitación' }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>

  <v-snackbar v-model="noticeOpen" color="success" timeout="4000" role="status">{{ notice }}</v-snackbar>
</template>
