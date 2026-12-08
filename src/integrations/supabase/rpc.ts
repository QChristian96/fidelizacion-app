import { supabase } from './client'
import type {
  BusinessRegistrationResult,
  BusinessReviewResult,
  BusinessSetup,
  JoinCodeResult,
  JoinResult,
  MyContext,
  ProgramConfigurationResult,
  ReviewQueueItem,
} from './types'

type RpcName =
  | 'recover_reward_redemption'
  | 'inspect_reward_redemption'
  | 'confirm_reward_redemption'
  | 'get_my_rewards'
  | 'authorize_reward_redemption'
  | 'cancel_reward_authorization'
  | 'get_my_redemptions'
  | 'list_reward_catalog'
  | 'create_reward'
  | 'update_reward'
  | 'replenish_reward'
  | 'list_pending_redemptions'
  | 'deliver_reward_redemption'
  | 'reverse_reward_redemption'
  | 'register_business'
  | 'review_business'
  | 'resubmit_business'
  | 'configure_stamp_program'
  | 'activate_stamp_program'
  | 'configure_initial_reward'
  | 'configure_initial_card'
  | 'recover_business_registration'
  | 'replenish_initial_reward'
  | 'recover_reward_replenishment'
  | 'revoke_business_join_code'
  | 'regenerate_business_join_code'
  | 'join_business'
  | 'get_my_context'
  | 'get_my_stamp_card'
  | 'identify_stamp_customer'
  | 'award_stamp'
  | 'list_business_review_queue'
  | 'get_business_setup'
  | 'list_employees'
  | 'create_employee'
  | 'disable_employee'
  | 'issue_employee_invitation'
  | 'reset_employee_access'
  | 'get_employee_invitation'
  | 'prepare_employee_invitation'
  | 'create_employee_with_invitation'

export class RpcError extends Error {
  constructor(message: string, readonly code: string) { super(message); this.name = 'RpcError' }
}

export function isDefinitiveInputError(error: unknown) {
  return error instanceof RpcError && ['22023', '22003', '23505', '23514'].includes(error.code)
}

async function callRpc<T>(name: RpcName, args?: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.rpc(name, args)

  if (error) {
    throw new RpcError(error.message, error.code)
  }

  return data as T
}

export function getMyContext() {
  return callRpc<MyContext>('get_my_context')
}

export interface RegisterBusinessInput {
  businessName: string
  businessRuc: string | null
  businessAddress: string
  businessDistrict: string
  initialBranchName: string
  requestKey: string
}

export function registerBusiness(input: RegisterBusinessInput) {
  return callRpc<BusinessRegistrationResult>('register_business', {
    business_name: input.businessName,
    business_ruc: input.businessRuc,
    business_address: input.businessAddress,
    business_district: input.businessDistrict,
    initial_branch_name: input.initialBranchName,
    request_key: input.requestKey,
  })
}

export function reviewBusiness(
  businessId: string,
  decision: 'APPROVE' | 'REJECT',
  decisionReason: string | null,
) {
  return callRpc<BusinessReviewResult>('review_business', {
    target_business_id: businessId,
    decision,
    decision_reason: decisionReason,
  })
}

export interface ResubmitBusinessInput extends RegisterBusinessInput {
  businessId: string
}

export function resubmitBusiness(input: ResubmitBusinessInput) {
  return callRpc<BusinessReviewResult & { idempotent_replay: boolean }>('resubmit_business', {
    target_business_id: input.businessId,
    business_name: input.businessName,
    business_ruc: input.businessRuc,
    business_address: input.businessAddress,
    business_district: input.businessDistrict,
    request_key: input.requestKey,
  })
}

export function configureStampProgram(
  businessId: string,
  programName: string,
  minimumPurchaseAmount: number | null,
  allowVisitWithoutPurchase: boolean,
) {
  return callRpc<ProgramConfigurationResult>('configure_stamp_program', {
    target_business_id: businessId,
    program_name: programName,
    minimum_purchase_amount: minimumPurchaseAmount,
    allow_visit_without_purchase: allowVisitWithoutPurchase,
  })
}

export function activateStampProgram(businessId: string) {
  return callRpc<ProgramConfigurationResult>('activate_stamp_program', {
    target_business_id: businessId,
  })
}

export function regenerateBusinessJoinCode(businessId: string) {
  return callRpc<JoinCodeResult>('regenerate_business_join_code', {
    target_business_id: businessId,
  })
}

export function joinBusinessByQrToken(qrToken: string) {
  return callRpc<JoinResult>('join_business', { qr_token: qrToken })
}

export function joinBusinessByManualCode(businessId: string, manualCode: string) {
  return callRpc<JoinResult>('join_business', {
    target_business_id: businessId,
    manual_code: manualCode,
  })
}

export function listBusinessReviewQueue() {
  return callRpc<ReviewQueueItem[]>('list_business_review_queue')
}

export function getBusinessSetup(businessId: string) {
  return callRpc<BusinessSetup>('get_business_setup', {
    target_business_id: businessId,
  })
}

export function configureInitialReward(businessId: string, name: string, cost: number, stock: number) {
  return callRpc<{ reward_id: string; version: number; available_quantity: number; program_status: 'DRAFT' | 'ACTIVE'; changed: boolean }>('configure_initial_reward', {
    target_business_id: businessId,
    reward_name: name,
    reward_cost: cost,
    initial_stock: stock,
  })
}

export function replenishInitialReward(businessId: string, quantity: number, requestKey: string) {
  return callRpc<{ reward_id: string; available_quantity: number; idempotent_replay: boolean }>('replenish_initial_reward', { target_business_id: businessId, quantity, request_key: requestKey })
}

export function revokeBusinessJoinCode(businessId: string) {
  return callRpc<{ business_id: string; revoked_count: number; idempotent_replay: boolean }>('revoke_business_join_code', { target_business_id: businessId })
}

export function recoverBusinessRegistration(requestKey: string) {
  return callRpc<BusinessRegistrationResult | null>('recover_business_registration', { target_request_key: requestKey })
}

export function configureInitialCard(businessId: string, programName: string, minimum: number | null, allowVisit: boolean, reward: string, cost: number, stock: number) {
  return callRpc<ProgramConfigurationResult>('configure_initial_card', { target_business_id: businessId, program_name: programName, minimum_purchase_amount: minimum, allow_visit_without_purchase: allowVisit, reward_name: reward, reward_cost: cost, initial_stock: stock })
}

export function recoverRewardReplenishment(businessId: string, quantity: number, requestKey: string) {
  return callRpc<{ reward_id: string; available_quantity: number; idempotent_replay: boolean } | null>('recover_reward_replenishment', { target_business_id: businessId, quantity, request_key: requestKey })
}

export type StampCard = { enrollment_id: string; balance: number; qr_token: string; manual_code: string }
export type StampCustomer = { ok: true; enrollment_id: string; balance: number; minimum_purchase_amount: number | null; allow_visit_without_purchase: boolean } | { ok: false; error: string }
export type StampRequest = { enrollmentId: string; kind: 'PURCHASE' | 'VISIT'; amount: number | null; requestKey: string }
export function getMyStampCard(businessId: string) {
  return callRpc<StampCard>('get_my_stamp_card', { target_business_id: businessId })
}
export function identifyStampCustomer(businessId: string, code: string) {
  return callRpc<StampCustomer>('identify_stamp_customer', { target_business_id: businessId, customer_code: code })
}
export function awardStamp(businessId: string, request: StampRequest) {
  return callRpc<{ operation_id: string; balance: number; idempotent_replay: boolean }>('award_stamp', { target_business_id: businessId, target_enrollment_id: request.enrollmentId, operation_kind: request.kind, consumption_amount: request.amount, request_key: request.requestKey })
}

export type EmployeeSummary = { id: string; name: string; status: 'PENDING' | 'ACTIVE' | 'DISABLED'; branch_name: string; invitation_state?: 'NONE'|'EXPIRED'|'LEGACY'|'READY' }
export function listEmployees(businessId: string) { return callRpc<EmployeeSummary[]>('list_employees', { target_business_id: businessId }) }
export function createEmployee(businessId: string, name: string, requestKey: string) { return callRpc<{id:string;status:EmployeeSummary['status'];idempotent_replay:boolean}>('create_employee', {target_business_id:businessId,employee_name:name,request_key:requestKey}) }
export function disableEmployee(businessId: string, employeeId: string) { return callRpc<{id:string;status:'DISABLED'}>('disable_employee',{target_business_id:businessId,target_employee_id:employeeId}) }

export function issueEmployeeInvitation(businessId:string,employeeId:string,token:string) { return callRpc<{employee_id:string;expires_at:string;idempotent_replay:boolean}>('issue_employee_invitation',{target_business_id:businessId,target_employee_id:employeeId,activation_token:token}) }

export function resetEmployeeAccess(businessId:string,employeeId:string,token:string) { return callRpc<{employee_id:string;expires_at:string;idempotent_replay:boolean}>('reset_employee_access',{target_business_id:businessId,target_employee_id:employeeId,activation_token:token}) }

export type EmployeeInvitation = {token:string;expires_at:string}
export function getEmployeeInvitation(businessId:string,employeeId:string) { return callRpc<EmployeeInvitation|null>('get_employee_invitation',{target_business_id:businessId,target_employee_id:employeeId}) }
export function prepareEmployeeInvitation(businessId:string,employeeId:string,nonce:string,reset:boolean) { return callRpc<EmployeeInvitation>('prepare_employee_invitation',{target_business_id:businessId,target_employee_id:employeeId,request_nonce:nonce,reset_access:reset}) }
export function createEmployeeWithInvitation(businessId:string,name:string,key:string) { return callRpc<{employee:EmployeeSummary;invitation:EmployeeInvitation|null}>('create_employee_with_invitation',{target_business_id:businessId,employee_name:name,request_key:key}) }

export type CatalogReward = {
  id: string; version_id: string; version: number; name: string; cost: number
  available_quantity: number; is_active: boolean; is_initial: boolean
}
export type RewardCatalog = { cost_locked: boolean; rewards: CatalogReward[] }
export type PendingRedemption = {
  redemption_id: string; reward_name: string; cost: number
  confirmed_at: string; branch_name: string; receipt: string
}
export type CatalogMutation =
  | { kind: 'create'; name: string; cost: number; stock: number; key: string }
  | { kind: 'update'; id: string; versionId: string; name: string; cost: number; active: boolean; key: string }
  | { kind: 'replenish'; id: string; quantity: number; key: string }
  | { kind: 'deliver'; id: string }
  | { kind: 'reverse'; id: string; reason: string; key: string }

export function listRewardCatalog(businessId: string) {
  return callRpc<RewardCatalog>('list_reward_catalog', { target_business_id: businessId })
}
export function listPendingRedemptions(businessId: string) {
  return callRpc<PendingRedemption[]>('list_pending_redemptions', { target_business_id: businessId })
}
export function executeCatalogMutation(businessId: string, request: CatalogMutation) {
  const base = { target_business_id: businessId }
  switch (request.kind) {
    case 'create': return callRpc<unknown>('create_reward', { ...base, reward_name: request.name, reward_cost: request.cost, initial_stock: request.stock, request_key: request.key })
    case 'update': return callRpc<unknown>('update_reward', { ...base, target_reward_id: request.id, expected_version_id: request.versionId, reward_name: request.name, reward_cost: request.cost, reward_active: request.active, request_key: request.key })
    case 'replenish': return callRpc<unknown>('replenish_reward', { ...base, target_reward_id: request.id, quantity: request.quantity, request_key: request.key })
    case 'deliver': return callRpc<unknown>('deliver_reward_redemption', { ...base, target_redemption_id: request.id })
    case 'reverse': return callRpc<unknown>('reverse_reward_redemption', { ...base, target_redemption_id: request.id, reversal_reason: request.reason, request_key: request.key })
  }
}

export type CustomerRewards = { balance: number; business_active: boolean; rewards: CatalogReward[] }
export type RewardAuthorization = { authorization_id: string; qr_token: string; manual_code: string; expires_at: string; reward_name: string; cost: number }
export type CustomerRedemption = { redemption_id: string; receipt: string; reward_name: string; cost: number; status: 'CONFIRMED' | 'DELIVERED' | 'REVERSED'; confirmed_at: string; delivered_at: string | null; reversed_at: string | null }
export function getMyRewards(businessId: string) {
  return callRpc<CustomerRewards>('get_my_rewards', { target_business_id: businessId })
}
export function authorizeReward(businessId: string, reward: CatalogReward) {
  return callRpc<RewardAuthorization>('authorize_reward_redemption', { target_business_id: businessId, target_reward_id: reward.id, expected_version_id: reward.version_id })
}
export function cancelRewardAuthorization(businessId: string, authorizationId: string) {
  return callRpc<{ cancelled: boolean }>('cancel_reward_authorization', { target_business_id: businessId, target_authorization_id: authorizationId })
}
export function getMyRedemptions(businessId: string) {
  return callRpc<CustomerRedemption[]>('get_my_redemptions', { target_business_id: businessId })
}

export type RedemptionPreview = { ok: true; authorization_id: string; reward_name: string; cost: number; balance: number; remaining_balance: number; expires_at: string } | { ok: false; error: string }
export type RedemptionRequest = { code: string; authorizationId: string; key: string; deliverNow: boolean }
export type RedemptionResult = { ok: true; redemption_id: string; status: 'CONFIRMED' | 'DELIVERED' | 'REVERSED'; balance: number; available_quantity: number; idempotent_replay: boolean } | { ok: false; error: string }
export function inspectRedemption(businessId: string, code: string) {
  return callRpc<RedemptionPreview>('inspect_reward_redemption', { target_business_id: businessId, redemption_code: code })
}
export function redemptionArgs(businessId: string, request: RedemptionRequest) {
  return { target_business_id: businessId, redemption_code: request.code, expected_authorization_id: request.authorizationId, request_key: request.key, deliver_now: request.deliverNow }
}
export function confirmRedemption(businessId: string, request: RedemptionRequest) {
  return callRpc<RedemptionResult>('confirm_reward_redemption', redemptionArgs(businessId, request))
}

export type RedemptionRecovery = { authorizationId: string; key: string }
export function redemptionRecoveryArgs(businessId: string, request: RedemptionRecovery) {
  return { target_business_id: businessId, target_request_key: request.key, target_authorization_id: request.authorizationId }
}
export function recoverRedemption(businessId: string, request: RedemptionRecovery) {
  return callRpc<Extract<RedemptionResult, { ok: true }> | null>('recover_reward_redemption', redemptionRecoveryArgs(businessId, request))
}
