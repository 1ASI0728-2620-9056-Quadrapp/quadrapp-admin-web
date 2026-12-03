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

/** Unknown spaces never count as free. */
export interface OccupancyCounts {
  capacity: number
  free: number
  occupied: number
  unknown: number
}

/** `withIssues` includes the unreachable and the low-battery devices. */
export interface DeviceCounts {
  total: number
  healthy: number
  withIssues: number
  unreachable: number
  lowBattery: number
}

export type InstitutionStatus = 'ONBOARDING' | 'ACTIVE' | 'INACTIVE'

/** A device without communication; gateways first. */
export interface PlatformAlert {
  deviceId: number
  hardwareId: string
  type: DeviceType
  institutionId: number
  institutionName: string
  parkingLotId: number
  parkingLotName: string
  lastSeenAt: string | null
}

export interface PlatformLot {
  id: number
  name: string
  active: boolean
  occupancy: OccupancyCounts
  devices: DeviceCounts
}

/** GET /platform/institutions/{institutionId} and each row of the overview. */
export interface PlatformInstitution {
  id: number
  name: string
  status: InstitutionStatus
  occupancy: OccupancyCounts
  devices: DeviceCounts
  parkingLots: PlatformLot[]
}

/** GET /platform/overview */
export interface PlatformOverview {
  serverTime: string
  institutions: number
  activeInstitutions: number
  onboardingInstitutions: number
  parkingLots: number
  occupancy: OccupancyCounts
  devices: DeviceCounts
  alerts: PlatformAlert[]
  institutionRows: PlatformInstitution[]
}

export type DeviceType = 'SPACE_SENSOR' | 'PASS_SENSOR' | 'GATEWAY'
export type DeviceStatus = 'OPERATIONAL' | 'LOW_BATTERY' | 'UNREACHABLE'

export interface InventoryDevice {
  id: number
  hardwareId: string
  type: DeviceType
  status: DeviceStatus
  institutionId: number
  institutionName: string
  parkingLotId: number
  parkingLotName: string
  gatewayId: number | null
  spaceId: number | null
  spaceLabel: string | null
  accessId: number | null
  accessName: string | null
  batteryPct: number | null
  firmwareVersion: string | null
  lastSeenAt: string | null
  registeredAt: string
}

/** GET /platform/devices; the counts cover every device that matches the filters. */
export interface DevicePage {
  serverTime: string
  page: number
  size: number
  totalItems: number
  counts: DeviceCounts
  items: InventoryDevice[]
}

export interface InstitutionDomain {
  id: number
  institutionId: number
  domain: string
  verified: boolean
  verifiedAt: string | null
}

/** GET /iam/institutions */
export interface InstitutionDirectoryEntry {
  id: number
  name: string
  status: InstitutionStatus
  domains: InstitutionDomain[]
  /** `status` is INVITED until the invitation is accepted. */
  firstAdministrator: { id: number; email: string; fullName: string; status: string } | null
  createdAt: string
}

export interface Institution {
  id: number
  name: string
  active: boolean
  createdAt: string
  updatedAt: string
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

/** POST /iam/institutions/onboardings */
export interface OnboardingRequest {
  name: string
  domains: string[]
  adminEmail: string
}

/** POST /iam/invitation-acceptances */
export interface InvitationAcceptanceRequest {
  invitationToken: string
  fullName: string
}

export interface ApiErrorResponse {
  status?: number
  message?: string
  detail?: string
  title?: string
}
