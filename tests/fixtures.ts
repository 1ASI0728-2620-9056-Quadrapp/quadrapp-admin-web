import type { DevicePage, InstitutionDirectoryEntry, PlatformInstitution, PlatformOverview } from '../src/types'

export const overview: PlatformOverview = {
  serverTime: '2026-12-03T12:00:00Z',
  institutions: 3,
  activeInstitutions: 2,
  onboardingInstitutions: 1,
  parkingLots: 4,
  occupancy: { capacity: 200, free: 120, occupied: 70, unknown: 10 },
  devices: { total: 50, healthy: 44, withIssues: 6, unreachable: 4, lowBattery: 2 },
  alerts: [
    {
      deviceId: 31,
      hardwareId: 'GW-UPC-01',
      type: 'GATEWAY',
      institutionId: 7,
      institutionName: 'Universidad Peruana de Ciencias',
      parkingLotId: 11,
      parkingLotName: 'Sótano Monterrico',
      lastSeenAt: '2026-12-03T10:00:00Z',
    },
  ],
  institutionRows: [
    {
      id: 7,
      name: 'Universidad Peruana de Ciencias',
      status: 'ACTIVE',
      occupancy: { capacity: 150, free: 90, occupied: 55, unknown: 5 },
      devices: { total: 40, healthy: 36, withIssues: 4, unreachable: 3, lowBattery: 1 },
      parkingLots: [],
    },
    {
      id: 8,
      name: 'Universidad del Pacífico Sur',
      status: 'ONBOARDING',
      occupancy: { capacity: 0, free: 0, occupied: 0, unknown: 0 },
      devices: { total: 0, healthy: 0, withIssues: 0, unreachable: 0, lowBattery: 0 },
      parkingLots: [],
    },
  ],
}

export const institution: PlatformInstitution = {
  id: 7,
  name: 'Universidad Peruana de Ciencias',
  status: 'ACTIVE',
  occupancy: { capacity: 150, free: 90, occupied: 55, unknown: 5 },
  devices: { total: 40, healthy: 36, withIssues: 4, unreachable: 3, lowBattery: 1 },
  parkingLots: [
    {
      id: 11,
      name: 'Sótano Monterrico',
      active: true,
      occupancy: { capacity: 100, free: 60, occupied: 38, unknown: 2 },
      devices: { total: 30, healthy: 27, withIssues: 3, unreachable: 2, lowBattery: 1 },
    },
    {
      id: 12,
      name: 'Playa San Isidro',
      active: false,
      occupancy: { capacity: 50, free: 30, occupied: 17, unknown: 3 },
      devices: { total: 10, healthy: 9, withIssues: 1, unreachable: 1, lowBattery: 0 },
    },
  ],
}

export const directory: InstitutionDirectoryEntry[] = [
  {
    id: 7,
    name: 'Universidad Peruana de Ciencias',
    status: 'ACTIVE',
    domains: [
      { id: 1, institutionId: 7, domain: 'upc.edu.pe', verified: true, verifiedAt: '2026-11-01T00:00:00Z' },
    ],
    firstAdministrator: { id: 20, email: 'rosa@upc.edu.pe', fullName: 'Rosa Díaz', status: 'ACTIVE' },
    createdAt: '2026-11-01T00:00:00Z',
  },
  {
    id: 8,
    name: 'Universidad del Pacífico Sur',
    status: 'ONBOARDING',
    domains: [
      { id: 2, institutionId: 8, domain: 'ups.edu.pe', verified: true, verifiedAt: '2026-12-01T00:00:00Z' },
    ],
    firstAdministrator: { id: 21, email: 'luis@ups.edu.pe', fullName: '', status: 'INVITED' },
    createdAt: '2026-12-01T00:00:00Z',
  },
]

export const devicePage: DevicePage = {
  serverTime: '2026-12-03T12:00:00Z',
  page: 0,
  size: 20,
  totalItems: 2,
  counts: { total: 2, healthy: 1, withIssues: 1, unreachable: 1, lowBattery: 0 },
  items: [
    {
      id: 31,
      hardwareId: 'GW-UPC-01',
      type: 'GATEWAY',
      status: 'UNREACHABLE',
      institutionId: 7,
      institutionName: 'Universidad Peruana de Ciencias',
      parkingLotId: 11,
      parkingLotName: 'Sótano Monterrico',
      gatewayId: null,
      spaceId: null,
      spaceLabel: null,
      accessId: null,
      accessName: null,
      batteryPct: null,
      firmwareVersion: '1.4.0',
      lastSeenAt: '2026-12-03T10:00:00Z',
      registeredAt: '2026-11-10T00:00:00Z',
    },
    {
      id: 32,
      hardwareId: 'SN-UPC-0042',
      type: 'SPACE_SENSOR',
      status: 'OPERATIONAL',
      institutionId: 7,
      institutionName: 'Universidad Peruana de Ciencias',
      parkingLotId: 11,
      parkingLotName: 'Sótano Monterrico',
      gatewayId: 31,
      spaceId: 5,
      spaceLabel: 'A-12',
      accessId: null,
      accessName: null,
      batteryPct: 87,
      firmwareVersion: '2.0.1',
      lastSeenAt: '2026-12-03T11:59:00Z',
      registeredAt: '2026-11-10T00:00:00Z',
    },
  ],
}
