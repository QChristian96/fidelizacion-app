export type BusinessStatus = 'PENDING' | 'ACTIVE' | 'REJECTED' | 'SUSPENDED' | 'CLOSED'

export type ProgramStatus = 'DRAFT' | 'ACTIVE'

export type MembershipRole = 'OWNER' | 'EMPLOYEE'

export interface MembershipSummary {
  business_id: string
  business_name: string
  business_status: BusinessStatus
  roles: MembershipRole[]
}

export interface EnrollmentSummary {
  enrollment_id: string
  business_id: string
  business_name: string
  program_id: string
  program_name: string
  reward?: { name: string; cost: number; available: boolean } | null
}

export interface MyContext {
  user_id: string
  is_anonymous: boolean
  is_platform_admin: boolean
  memberships: MembershipSummary[]
  enrollments: EnrollmentSummary[]
}

export interface BusinessSetup {
  business: {
    id: string
    name: string
    ruc: string | null
    address: string
    district: string
    status: BusinessStatus
    rejection_reason?: string | null
  }
  branches: Array<{ id: string; name: string; is_active: boolean }>
  program: {
    id: string
    name: string
    status: ProgramStatus
    rules_locked: boolean
    minimum_purchase_amount: number | null
    allow_visit_without_purchase: boolean
    version: number
  } | null
  reward: { id: string; name: string; cost: number; version: number; is_active: boolean; available_quantity: number } | null
  join_code: { qr_token: string; created_at: string; manual_code?: string | null } | null
  has_active_join_code?: boolean
}

export interface BusinessRegistrationResult {
  business_id: string
  status: BusinessStatus
  possible_duplicate_count: number
  idempotent_replay: boolean
}

export interface BusinessReviewResult {
  business_id: string
  status: BusinessStatus
}

export interface ProgramConfigurationResult {
  program_id: string
  status: ProgramStatus
  version: number
}

export interface JoinCodeResult {
  business_id: string
  qr_token: string
  manual_code: string
}

export interface JoinResult {
  ok: boolean
  error?: string
  business_id?: string
  program_id?: string
  enrollment_id?: string
  created?: boolean
}

export interface ReviewQueueItem {
  business_id: string
  name: string
  ruc: string | null
  address: string
  district: string
  submitted_at: string
  possible_duplicate_count: number
}
