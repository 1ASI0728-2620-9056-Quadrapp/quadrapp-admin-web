<script setup lang="ts">
defineProps<{
  eyebrow?: string
  title: string
  subtitle: string
}>()
</script>

<template>
  <div class="d-flex flex-wrap align-end justify-space-between ga-4 mb-7">
    <div>
      <div v-if="eyebrow" class="eyebrow mb-2">{{ eyebrow }}</div>
      <h1 class="page-title">{{ title }}</h1>
      <p class="page-subtitle">{{ subtitle }}</p>
    </div>
    <div v-if="$slots.actions" class="d-flex flex-wrap ga-2">
      <slot name="actions" />
    </div>
  </div>
</template>
