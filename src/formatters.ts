import type { DeviceIncident } from './types'

const categoryLabels: Record<string, string> = {
  NO_COMMUNICATION: 'Sin comunicación',
  WRONG_DATA: 'Datos incorrectos',
  LOW_BATTERY: 'Batería baja',
  OTHER: 'Otro',
}

const incidentTypeLabels: Record<string, string> = {
  NO_HEARTBEAT: 'Sin señal del dispositivo',
  LOW_BATTERY: 'Batería baja',
  UNREGISTERED_DEVICE: 'Dispositivo no registrado',
  UNMAPPED_SENSOR: 'Sensor sin asignar',
  INVALID_MESSAGE: 'Mensaje inválido',
  USER_REPORT: 'Reporte del personal',
}

/** Reported incidents carry a category; automatic ones only a type. */
export function incidentCategoryLabel(
  incident: Pick<DeviceIncident, 'category' | 'type'>,
): string {
  if (typeof incident.category === 'string' && incident.category.trim()) {
    return categoryLabels[incident.category] ?? incident.category.replaceAll('_', ' ')
  }
  if (typeof incident.type === 'string' && incident.type.trim()) {
    return incidentTypeLabels[incident.type] ?? incident.type.replaceAll('_', ' ')
  }
  return 'Sin categoría'
}

/** Greeting for the local time of day. */
export function greeting(now: Date = new Date()): string {
  const hour = now.getHours()
  if (hour < 12) return 'Buenos días'
  if (hour < 19) return 'Buenas tardes'
  return 'Buenas noches'
}
