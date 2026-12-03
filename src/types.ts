export type UserRole = 'ADMIN' | 'OPERATOR' | 'DRIVER' | 'PLATFORM_ADMIN'

export interface User {
  id: number
  institutionId: number | null
  email: string
  fullName: string
  role: UserRole
  status: string
}

export interface AuthResponse {
  user: User
  accessToken: string
  refreshToken: string
  expiresIn: number
  expiresAt: string
}

export interface ParkingLot {
  id: number
  institutionId: number
  name: string
  address: string | null
  opensAt: string | null
  closesAt: string | null
  saturationThresholdPct: number
  lowBatteryThresholdPct: number
  staleAfterSeconds: number
  flowWindowMinutes: number
  accuracyMarginPct: number
  occupiedDebounceS: number
  freedDebounceS: number
  lowAvailabilityPct: number
  layoutVersion: number
  active: boolean
}

export interface Zone {
  id: number
  parkingLotId: number
  name: string
  description: string | null
  sortOrder: number
}

export interface Level {
  id: number
  zoneId: number
  name: string
  sortOrder: number
}

export interface Space {
  id: number
  levelId: number
  label: string
  type: 'STANDARD' | 'ACCESSIBLE'
  posX: number | null
  posY: number | null
  status: 'FREE' | 'OCCUPIED' | 'UNKNOWN'
  active: boolean
}

export interface ParkingAccess {
  id: number
  parkingLotId: number
  name: string
  type: 'ENTRY' | 'EXIT' | 'BIDIRECTIONAL'
  flowCountingEnabled: boolean
}

export interface Occupancy {
  scopeType: string
  scopeId: number
  takenAt: string
  totalSpaces: number
  freeCount: number
  occupiedCount: number
  unknownCount: number
}

export interface OccupancySnapshot extends Occupancy {
  id: number
  zoneId: number
}

export interface Device {
  id: number
  parkingLotId: number
  hardwareId: string
  type: 'SPACE_SENSOR' | 'PASS_SENSOR' | 'GATEWAY'
  reportIntervalSeconds: number
  status: 'OPERATIONAL' | 'UNREACHABLE' | 'LOW_BATTERY' | 'DECOMMISSIONED'
  gatewayId: number | null
  spaceId: number | null
  accessId: number | null
  directional: boolean | null
  batteryPct: number | null
  firmwareVersion: string | null
  lastSeenAt: string | null
  decommissionedAt: string | null
}

export interface DeviceIncident {
  id: number
  parkingLotId: number
  deviceId: number | null
  hardwareId: string | null
  type: string
  category: 'NO_COMMUNICATION' | 'WRONG_DATA' | 'LOW_BATTERY' | 'OTHER' | null
  details: string | null
  occurredAt: string
  resolvedAt: string | null
  open: boolean
}

export interface Forecast {
  id: number
  parkingLotId: number
  horizonMinutes: number
  generatedAt: string
  targetAt: string
  expectedOccupancyPct: number
  confidence: number
  confidenceLevel: string
  method: string
  modelVersion: string
  observedOccupancyPct: number | null
  absoluteError: number | null
}

export interface AccuracyReport {
  parkingLotId: number
  from: string
  to: string
  accuracyMarginPct: number
  computable: boolean
  models: {
    modelVersion: string
    horizonMinutes: number
    evaluatedForecasts: number
    meanAbsoluteErrorPct: number | null
    withinMarginPct: number | null
  }[]
}

export interface CalendarEvent {
  id: number
  parkingLotId: number | null
  zoneId: number | null
  name: string
  startAt: string
  endAt: string
  type: 'CLASSES' | 'EXAMS' | 'RECESS' | 'CAMPUS_EVENT'
  impact: 'LOW' | 'MEDIUM' | 'HIGH' | null
  cancelledAt: string | null
}

export interface InstitutionDomain {
  id: number
  institutionId: number
  domain: string
  verified: boolean
  verifiedAt: string | null
}

export interface InstitutionUser {
  id: number
  institutionId: number
  email: string
  fullName: string
  role: UserRole
  status: string
  lastLoginAt: string | null
}

export interface ApiErrorResponse {
  message?: string
  detail?: string
  title?: string
}
