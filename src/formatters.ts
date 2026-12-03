import type { DeviceStatus, DeviceType, InstitutionStatus, OccupancyCounts, UserRole } from './types'

const institutionStatusLabels: Record<InstitutionStatus, string> = {
  ACTIVE: 'Activa',
  ONBOARDING: 'Onboarding',
  INACTIVE: 'Inactiva',
}

const institutionStatusColors: Record<InstitutionStatus, string> = {
  ACTIVE: 'success',
  ONBOARDING: 'info',
  INACTIVE: 'grey',
}

const deviceStatusLabels: Record<DeviceStatus, string> = {
  OPERATIONAL: 'Operativo',
  LOW_BATTERY: 'Batería baja',
  UNREACHABLE: 'Sin comunicación',
}

const deviceStatusColors: Record<DeviceStatus, string> = {
  OPERATIONAL: 'success',
  LOW_BATTERY: 'warning',
  UNREACHABLE: 'error',
}

const deviceTypeLabels: Record<DeviceType, string> = {
  SPACE_SENSOR: 'Sensor de espacio',
  PASS_SENSOR: 'Sensor de paso',
  GATEWAY: 'Gateway',
}

const roleLabels: Record<UserRole, string> = {
  PLATFORM_ADMIN: 'Administrador de plataforma',
  ADMIN: 'Administrador',
  OPERATOR: 'Operador',
  DRIVER: 'Conductor',
}

const userStatusLabels: Record<string, string> = {
  ACTIVE: 'Activo',
  INVITED: 'Invitación pendiente',
  INACTIVE: 'Inactivo',
}

export function institutionStatusLabel(status: string): string {
  return institutionStatusLabels[status as InstitutionStatus] ?? status
}

export function institutionStatusColor(status: string): string {
  return institutionStatusColors[status as InstitutionStatus] ?? 'grey'
}

export function deviceStatusLabel(status: string): string {
  return deviceStatusLabels[status as DeviceStatus] ?? status
}

export function deviceStatusColor(status: string): string {
  return deviceStatusColors[status as DeviceStatus] ?? 'grey'
}

export function deviceTypeLabel(type: string): string {
  return deviceTypeLabels[type as DeviceType] ?? type
}

export function roleLabel(role: string): string {
  return roleLabels[role as UserRole] ?? role
}

export function userStatusLabel(status: string): string {
  return userStatusLabels[status] ?? status
}

/** Occupied share of the capacity; null when there is no capacity. */
export function occupancyPct(counts: OccupancyCounts): number | null {
  return counts.capacity > 0 ? Math.round((counts.occupied / counts.capacity) * 100) : null
}

export function percentLabel(value: number | null): string {
  return value == null ? '—' : `${value}%`
}

export function dateTimeLabel(value: string | null | undefined): string {
  if (!value) return '—'
  return new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))
}

export const deviceStatuses = Object.keys(deviceStatusLabels) as DeviceStatus[]
export const deviceTypes = Object.keys(deviceTypeLabels) as DeviceType[]
