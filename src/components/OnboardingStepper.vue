<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { api } from '../api'
import { mapOnboardingError, type OnboardingField } from '../onboardingErrors'
import type { Institution, OnboardingRequest } from '../types'

const emit = defineEmits<{ created: [institution: Institution, request: OnboardingRequest]; cancel: [] }>()

const steps = [
  { value: 1, title: 'Datos de la universidad' },
  { value: 2, title: 'Dominios de correo' },
  { value: 3, title: 'Primer administrador' },
] as const
const fieldStep: Record<OnboardingField, number> = { name: 1, domains: 2, adminEmail: 3 }

const step = ref(1)
const name = ref('')
const domainInput = ref('')
const domains = ref<string[]>([])
const adminEmail = ref('')
const submitting = ref(false)
const generalError = ref('')
const errors = reactive<Record<OnboardingField, string>>({ name: '', domains: '', adminEmail: '' })

const domainPattern = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const emailDomain = computed(() => adminEmail.value.trim().split('@')[1]?.toLowerCase() ?? '')

function normalizeDomain(value: string): string {
  return value.trim().toLowerCase().replace(/^@+/, '')
}

function clearErrors(): void {
  errors.name = ''
  errors.domains = ''
  errors.adminEmail = ''
  generalError.value = ''
}

function addDomain(): void {
  const domain = normalizeDomain(domainInput.value)
  errors.domains = ''
  if (!domain) return
  if (!domainPattern.test(domain)) {
    errors.domains = 'Ingresa un dominio válido, por ejemplo upc.edu.pe.'
    return
  }
  if (domains.value.includes(domain)) {
    errors.domains = 'Ese dominio ya está en la lista.'
    return
  }
  if (domains.value.length >= 20) {
    errors.domains = 'Puedes registrar como máximo 20 dominios.'
    return
  }
  domains.value.push(domain)
  domainInput.value = ''
}

function removeDomain(domain: string): void {
  domains.value = domains.value.filter((item) => item !== domain)
}

function validateStep(current: number): boolean {
  clearErrors()
  if (current === 1) {
    const value = name.value.trim()
    if (!value) errors.name = 'Ingresa el nombre de la universidad.'
    else if (value.length > 150) errors.name = 'El nombre admite como máximo 150 caracteres.'
    return !errors.name
  }
  if (current === 2) {
    if (domainInput.value.trim()) addDomain()
    if (errors.domains) return false
    if (!domains.value.length) errors.domains = 'Agrega al menos un dominio de correo.'
    return !errors.domains
  }
  const email = adminEmail.value.trim()
  if (!emailPattern.test(email)) errors.adminEmail = 'Ingresa un correo válido.'
  else if (!domains.value.includes(emailDomain.value)) {
    errors.adminEmail = `El correo debe pertenecer a uno de los dominios: ${domains.value.join(', ')}.`
  }
  return !errors.adminEmail
}

function next(): void {
  if (validateStep(step.value)) step.value += 1
}

function back(): void {
  clearErrors()
  step.value -= 1
}

async function submit(): Promise<void> {
  for (const current of [1, 2, 3]) {
    if (!validateStep(current)) {
      step.value = current
      return
    }
  }
  const request: OnboardingRequest = {
    name: name.value.trim(),
    domains: [...domains.value],
    adminEmail: adminEmail.value.trim(),
  }
  submitting.value = true
  try {
    const { data } = await api.post<Institution>('/iam/institutions/onboardings', request)
    emit('created', data, request)
  } catch (error) {
    const mapped = mapOnboardingError(error)
    if (mapped.field) {
      errors[mapped.field] = mapped.message
      step.value = fieldStep[mapped.field]
    } else {
      generalError.value = mapped.message
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div class="onboarding">
    <ol class="onboarding-steps mb-6" aria-label="Pasos del alta">
      <li
        v-for="item in steps"
        :key="item.value"
        :class="{ active: item.value === step, done: item.value < step }"
        :aria-current="item.value === step ? 'step' : undefined"
      >
        <span class="onboarding-step-number">{{ item.value }}</span>
        <span>{{ item.title }}</span>
      </li>
    </ol>
    <span data-test="current-step" :data-step="step" class="accessibility-only">Paso {{ step }} de 3</span>

    <v-alert v-if="generalError" data-test="general-error" type="error" variant="tonal" class="mb-4" role="alert">
      {{ generalError }}
    </v-alert>

    <section v-if="step === 1">
      <p class="text-muted mb-4">El nombre con el que la universidad aparecerá en Quadrapp.</p>
      <v-text-field
        v-model="name"
        data-test="name"
        label="Nombre de la universidad"
        placeholder="Universidad Peruana de Ciencias Aplicadas"
        variant="outlined"
        counter="150"
        :error-messages="errors.name"
        autofocus
        @keydown.enter.prevent="next"
      />
    </section>

    <section v-else-if="step === 2">
      <p class="text-muted mb-4">
        Los dominios de correo institucional. Quedan verificados al crear la universidad y solo sus correos
        pueden recibir invitaciones.
      </p>
      <div class="d-flex ga-2 align-start">
        <v-text-field
          v-model="domainInput"
          data-test="domain-input"
          label="Dominio"
          placeholder="upc.edu.pe"
          variant="outlined"
          :error-messages="errors.domains"
          @keydown.enter.prevent="addDomain"
        />
        <v-btn data-test="add-domain" variant="tonal" color="primary" height="56" class="text-none" @click="addDomain">
          Agregar
        </v-btn>
      </div>
      <div class="d-flex flex-wrap ga-2" data-test="domains">
        <v-chip v-for="domain in domains" :key="domain" closable @click:close="removeDomain(domain)">
          {{ domain }}
        </v-chip>
      </div>
    </section>

    <section v-else>
      <p class="text-muted mb-4">
        Le enviaremos una invitación para administrar la universidad. Su correo debe pertenecer a uno de los dominios.
      </p>
      <v-text-field
        v-model="adminEmail"
        data-test="admin-email"
        label="Correo del primer administrador"
        :placeholder="`nombre@${domains[0] ?? 'universidad.edu.pe'}`"
        type="email"
        variant="outlined"
        :error-messages="errors.adminEmail"
        @keydown.enter.prevent="submit"
      />
      <div class="quiet-alert pa-3">
        <strong>{{ name.trim() }}</strong> · {{ domains.join(', ') }}
      </div>
    </section>

    <div class="d-flex justify-space-between mt-6">
      <v-btn v-if="step > 1" data-test="back" variant="text" class="text-none" :disabled="submitting" @click="back">
        Atrás
      </v-btn>
      <v-btn v-else variant="text" class="text-none" @click="emit('cancel')">Cancelar</v-btn>
      <v-btn v-if="step < 3" data-test="next" color="primary" class="text-none" @click="next">Siguiente</v-btn>
      <v-btn
        v-else
        data-test="submit"
        color="primary"
        class="text-none font-weight-bold"
        prepend-icon="mdi-email-fast-outline"
        :loading="submitting"
        @click="submit"
      >
        Crear e invitar
      </v-btn>
    </div>
  </div>
</template>

<style scoped>
.onboarding-steps {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  padding: 0;
  list-style: none;
  color: #718e92;
  font-size: 0.875rem;
}

.onboarding-steps li {
  display: flex;
  align-items: center;
  gap: 8px;
}

.onboarding-steps li.active {
  color: #17333a;
  font-weight: 700;
}

.onboarding-step-number {
  display: grid;
  width: 26px;
  height: 26px;
  place-items: center;
  border-radius: 50%;
  background: #edf2f1;
}

.onboarding-steps li.active .onboarding-step-number,
.onboarding-steps li.done .onboarding-step-number {
  background: #1c8c81;
  color: #fff;
}
</style>
