import type { DeviceIncident } from './types'

/** Automatic incidents can arrive without a manual category. */
export function incidentCategoryLabel(
    incident: Pick<DeviceIncident, 'category' | 'type'>
): string {
    if (
        typeof incident.category === 'string' &&
        incident.category.trim()
    ) {
        return incident.category.replaceAll('_', ' ')
    }

    if (
        typeof incident.type === 'string' &&
        incident.type.trim()
    ) {
        return `Sin categoría · ${incident.type.replaceAll('_', ' ')}`
    }

    return 'Sin categoría'
}